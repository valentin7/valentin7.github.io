// The command panel: ⌘K (or Ctrl K, or the hint in the corner) opens a list of everything this site can do.
import { navigate } from "astro:transitions/client";
import { projects, site } from "../data/site";
import type { Water } from "./water";

type Command = { group: string; label: string; hint?: string; words?: string; run: () => void };

const go = (href: string) => {
  if (href.startsWith("http") || href.startsWith("mailto:")) window.open(href, "_blank", "noopener");
  else navigate(href);
};

export function startPalette(water: Water | null, toast: (text: string) => void) {
  const dialog = document.getElementById("palette") as HTMLDialogElement | null;
  const hint = document.querySelector<HTMLButtonElement>(".k-hint");
  if (!dialog || !hint) return;
  const input = dialog.querySelector("input")!;
  const list = dialog.querySelector("ul")!;

  const isMac = /Mac|iPhone|iPad/.test(navigator.platform);
  const touch = matchMedia("(hover: none)").matches;
  hint.innerHTML = touch ? "Menu" : isMac ? "<kbd>⌘</kbd><kbd>K</kbd>" : "<kbd>Ctrl</kbd><kbd>K</kbd>";

  const fixed: Command[] = [
    ...site.nav.map((item): Command => ({ group: "Go to", label: item.label, run: () => go(item.href) })),
    { group: "Read", label: "A random post", words: "surprise shuffle", run: () => randomPost() },
    { group: "Read", label: "Get the occasional email", hint: "Ideas and links", words: "newsletter subscribe sign up", run: () => go(site.newsletter.url) },
    { group: "Read", label: "RSS feed", words: "subscribe atom", run: () => go("/rss.xml") },
    ...projects.filter((p) => p.href).map((p): Command => ({ group: "Projects", label: p.name, hint: p.note, words: p.what, run: () => go(p.href!) })),
    ...site.links.map((link): Command => ({ group: "Say hello", label: link.label, words: "contact social", run: () => go(link.href) })),
    { group: "This page", label: "Copy link to this page", words: "share url", run: () => { navigator.clipboard?.writeText(location.href).then(() => toast("Link copied.")); } },
    { group: "This page", label: "See this site in 2018", words: "old version time machine", run: () => go("/2018") },
    ...(water ? [
      { group: "Water", label: "Make it rain", words: "play drops storm", run: () => { water.rain(9000); } },
      { group: "Water", label: "Send a wave", words: "play surf sweep", run: () => { water.sweep(); } },
    ] : []),
  ];

  // Posts come from the server the first time the panel opens, so new writing shows up without a rebuild.
  let posts: Command[] = [];
  let asked = false;
  const loadPosts = async () => {
    if (asked) return;
    asked = true;
    try {
      const found: { slug: string; title: string; date: string }[] = await (await fetch("/posts.json")).json();
      posts = found.map((p) => ({ group: "Writing", label: p.title, hint: p.date, run: () => go(`/writing/${p.slug}`) }));
      render();
    } catch { asked = false; }
  };
  const randomPost = () => {
    if (posts.length === 0) return go("/writing");
    posts[Math.floor(Math.random() * posts.length)]!.run();
  };

  let shown: Command[] = [];
  let at = 0;

  const render = () => {
    const tokens = input.value.toLowerCase().split(/\s+/).filter(Boolean);
    const all = [...fixed.slice(0, site.nav.length), ...posts, ...fixed.slice(site.nav.length)];
    shown = all.filter((c) => { const hay = `${c.label} ${c.group} ${c.hint ?? ""} ${c.words ?? ""}`.toLowerCase(); return tokens.every((t) => hay.includes(t)); });
    at = Math.min(at, Math.max(0, shown.length - 1));
    list.textContent = "";
    if (shown.length === 0) {
      const none = document.createElement("li");
      none.className = "none";
      none.textContent = "Nothing matches.";
      list.append(none);
      return;
    }
    let group = "";
    shown.forEach((c, i) => {
      if (c.group !== group) {
        group = c.group;
        const head = document.createElement("li");
        head.className = "group";
        head.textContent = group;
        head.setAttribute("role", "presentation");
        list.append(head);
      }
      const li = document.createElement("li");
      li.setAttribute("role", "option");
      li.setAttribute("aria-selected", String(i === at));
      li.dataset.i = String(i);
      const label = document.createElement("span");
      label.textContent = c.label;
      li.append(label);
      if (c.hint) { const h = document.createElement("span"); h.className = "sub"; h.textContent = c.hint; li.append(h); }
      list.append(li);
    });
  };

  const select = (i: number, scroll = true) => {
    at = (i + shown.length) % Math.max(1, shown.length);
    list.querySelectorAll<HTMLLIElement>("[role=option]").forEach((li) => {
      const on = Number(li.dataset.i) === at;
      li.setAttribute("aria-selected", String(on));
      if (on && scroll) li.scrollIntoView({ block: "nearest" });
    });
  };

  const run = (i: number) => {
    const c = shown[i];
    if (!c) return;
    dialog.close();
    c.run();
  };

  const open = () => {
    if (dialog.open) return dialog.close();
    input.value = "";
    at = 0;
    render();
    dialog.showModal();
    void loadPosts();
  };

  hint.addEventListener("click", open);
  addEventListener("keydown", (e) => {
    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") { e.preventDefault(); open(); }
  });
  input.addEventListener("input", () => { at = 0; render(); });
  dialog.addEventListener("keydown", (e) => {
    if (e.key === "ArrowDown") { e.preventDefault(); select(at + 1); }
    else if (e.key === "ArrowUp") { e.preventDefault(); select(at - 1); }
    else if (e.key === "Enter") { e.preventDefault(); run(at); }
  });
  list.addEventListener("pointermove", (e) => {
    const li = (e.target as HTMLElement).closest<HTMLLIElement>("[role=option]");
    if (li && Number(li.dataset.i) !== at) select(Number(li.dataset.i), false);
  });
  list.addEventListener("click", (e) => {
    const li = (e.target as HTMLElement).closest<HTMLLIElement>("[role=option]");
    if (li) run(Number(li.dataset.i));
  });
  // A click on the dimmed page behind the panel closes it.
  dialog.addEventListener("click", (e) => { if (e.target === dialog) dialog.close(); });
}
