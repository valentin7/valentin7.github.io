/**
 * Turning a Wide Angle Life feed into this site's pages. Plain code with no Astro in it, so the
 * server and the script that updates an open post (scripts/live-post.ts) do it the same way.
 */

export interface FeedPage {
  id: string;
  title: string;
  parent: string | null;
  created?: string;
  summary: string;
  markdown: string;
  /** The writing as HTML, with toggles, callouts and canvases kept. Feeds from before it have only Markdown. */
  html?: string;
}

export interface FeedLive {
  url: string;
  key: string;
  topic: string;
}

export interface Feed {
  updatedAt?: string;
  live?: FeedLive;
  pages: FeedPage[];
}

export const slugify = (s: string) =>
  s.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

/**
 * Every page in the feed gets an address here: posts first, so a post never loses its address to
 * a page inside another one with the same title.
 */
export function feedSlugs(pages: FeedPage[], taken: Iterable<string> = []): Map<string, string> {
  const seen = new Set(taken);
  const slugs = new Map<string, string>();
  const ordered = [...pages.filter((p) => p.parent === null), ...pages.filter((p) => p.parent !== null)];
  for (const p of ordered) {
    let slug = slugify(p.title) || p.id.toLowerCase();
    if (seen.has(slug)) slug = `${slug}-${slugify(p.id).slice(0, 6)}`;
    seen.add(slug);
    slugs.set(p.id, slug);
  }
  return slugs;
}

/** Links to pages inside the published page go to their address on this site instead of Wide Angle Life. */
export function localizeLinks(html: string, slugs: Map<string, string>): string {
  return html.replace(/<a class="wal-page" href="[^"]*" data-wal-page="([^"]+)">/g, (whole, id: string) => {
    const slug = slugs.get(id);
    return slug ? `<a class="wal-page" href="/writing/${slug}" data-wal-page="${id}">` : whole;
  });
}

/**
 * A heading that opens a post is its subtitle: it moves out of the writing and under the title.
 * The subtitle is HTML, since the heading can hold links or emphasis.
 */
export function splitSubtitle(html: string): { subtitle?: string; body: string } {
  const m = html.match(/^\s*<h([1-3])\b[^>]*>([\s\S]*?)<\/h\1>/);
  const subtitle = m?.[2]?.trim();
  if (!m || !subtitle) return { body: html };
  return { subtitle, body: html.slice(m[0].length) };
}
