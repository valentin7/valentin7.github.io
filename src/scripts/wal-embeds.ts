/**
 * HTML blocks from Wide Angle Life arrive as sandboxed iframes (`iframe.wal-html`) that can't size
 * themselves: each posts `{ walHtmlHeight }` to this page, and answers `{ walHtmlMeasure: true }`
 * with its height, so a frame that loaded before this script ran still gets sized.
 */
let listening = false;

function frameFor(source: MessageEventSource | null): HTMLIFrameElement | undefined {
  for (const f of document.querySelectorAll<HTMLIFrameElement>("iframe.wal-html")) {
    if (f.contentWindow === source) return f;
  }
}

export function sizeWalEmbeds() {
  if (!listening) {
    listening = true;
    window.addEventListener("message", (e) => {
      const h = e.data?.walHtmlHeight;
      if (typeof h !== "number") return;
      const f = frameFor(e.source);
      if (f) f.style.height = `${Math.min(4000, Math.max(24, h))}px`;
    });
  }
  for (const f of document.querySelectorAll<HTMLIFrameElement>("iframe.wal-html")) {
    f.contentWindow?.postMessage({ walHtmlMeasure: true }, "*");
    f.addEventListener("load", () => f.contentWindow?.postMessage({ walHtmlMeasure: true }, "*"), { once: true });
  }
}
