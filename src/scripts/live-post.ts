/**
 * A Wide Angle Life post updates in place while it's open: the app announces each publish on a
 * Realtime topic (the feed says which), and the post fetches the feed again and swaps its writing.
 * The notice carries the copy's hash, which goes on the feed's address so no cache answers with
 * the copy from before.
 */
import { type Feed, feedSlugs, localizeLinks, splitSubtitle } from "../data/feed";
import { sizeWalEmbeds } from "./wal-embeds";

interface LiveInfo {
  url: string;
  key: string;
  topic: string;
  feed: string;
  id: string;
  updatedAt: string;
}

let stop: (() => void) | null = null;

export function watchLivePost() {
  stop?.();
  stop = null;
  const el = document.querySelector<HTMLElement>("[data-live-post]");
  if (!el?.dataset.livePost) return;
  let info: LiveInfo;
  try {
    info = JSON.parse(el.dataset.livePost) as LiveInfo;
  } catch {
    return;
  }
  let shown = info.updatedAt;
  let stopped = false;
  let socket: WebSocket | null = null;
  let beat: ReturnType<typeof setInterval> | null = null;
  let retry: ReturnType<typeof setTimeout> | null = null;
  let attempts = 0;
  let ref = 0;

  const refresh = async (version?: string) => {
    try {
      const url = new URL(info.feed);
      if (version) url.searchParams.set("v", version);
      const res = await fetch(url, { cache: version ? "default" : "no-cache" });
      if (!res.ok || stopped) return;
      const feed = (await res.json()) as Feed;
      // A cache can still answer with an older copy than the one on screen: keep what's newer.
      if (feed.updatedAt && shown && feed.updatedAt < shown) return;
      const page = feed.pages.find((p) => p.id === info.id);
      if (!page?.html) return;
      shown = feed.updatedAt ?? shown;
      // Addresses for sub-pages, the way the server made them. Posts written as files here could
      // shift a clash's suffix; the server's address wins on the next load.
      const html = localizeLinks(page.html, feedSlugs(feed.pages));
      const subtitleEl = document.querySelector<HTMLElement>("[data-live-subtitle]");
      const { subtitle, body } = subtitleEl ? splitSubtitle(html) : { subtitle: undefined, body: html };
      el.innerHTML = body;
      if (subtitleEl) {
        subtitleEl.innerHTML = subtitle ?? "";
        subtitleEl.hidden = !subtitle;
      }
      sizeWalEmbeds();
      const title = document.querySelector("[data-live-title]");
      if (title && title.textContent !== page.title) {
        title.textContent = page.title;
        const at = document.title.lastIndexOf(" · ");
        document.title = at >= 0 ? `${page.title}${document.title.slice(at)}` : page.title;
      }
    } catch {}
  };

  const open = () => {
    if (stopped) return;
    const s = new WebSocket(
      `${info.url.replace(/^http/, "ws")}/realtime/v1/websocket?apikey=${encodeURIComponent(info.key)}&vsn=1.0.0`,
    );
    socket = s;
    const send = (m: Record<string, unknown>) => {
      if (s.readyState === WebSocket.OPEN) s.send(JSON.stringify({ ...m, ref: String(++ref) }));
    };
    s.onopen = () => {
      send({
        topic: `realtime:${info.topic}`,
        event: "phx_join",
        payload: {
          config: { broadcast: { self: false, ack: false }, presence: { key: "" }, private: false },
          access_token: info.key,
        },
        join_ref: "1",
      });
      beat = setInterval(() => send({ topic: "phoenix", event: "heartbeat", payload: {} }), 25_000);
    };
    s.onmessage = (e) => {
      try {
        const m = JSON.parse(String(e.data)) as {
          topic?: string;
          event?: string;
          payload?: { event?: string; payload?: { hash?: string } };
        };
        if (m.topic !== `realtime:${info.topic}`) return;
        if (m.event === "phx_reply") attempts = 0;
        if (m.event === "broadcast" && m.payload?.event === "published")
          void refresh(m.payload.payload?.hash || String(Date.now()));
      } catch {}
    };
    s.onclose = () => {
      if (beat) clearInterval(beat);
      beat = null;
      socket = null;
      if (stopped) return;
      attempts += 1;
      retry = setTimeout(open, Math.min(60_000, 1000 * 2 ** Math.min(attempts, 6)));
    };
  };
  open();

  // Coming back to the tab catches a publish missed while the socket was asleep.
  const onVisible = () => {
    if (document.visibilityState === "visible") void refresh();
  };
  document.addEventListener("visibilitychange", onVisible);

  stop = () => {
    stopped = true;
    document.removeEventListener("visibilitychange", onVisible);
    if (beat) clearInterval(beat);
    if (retry) clearTimeout(retry);
    socket?.close();
  };
  document.addEventListener("astro:before-swap", () => stop?.(), { once: true });
}
