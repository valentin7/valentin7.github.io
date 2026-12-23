import { site } from "./site";
import { type CollectionEntry, getCollection } from "astro:content";
import { Marked } from "marked";
import { type Feed, type FeedLive, type FeedPage, feedSlugs, localizeLinks, splitSubtitle } from "./feed";

/**
 * Posts come from two places and look the same to the pages that show them:
 *  - Markdown files in src/content/writing
 *  - pages published from Wide Angle Life, when WAL_BLOG_FEED is set to a published page's data
 *    address, like https://wideanglelife.com/api/published/<your-link>. Each page directly inside
 *    that published page is a post.
 */
export interface Post {
  slug: string;
  title: string;
  date: Date;
  summary?: string;
  draft: boolean;
  wip: boolean;
  words: number;
  entry?: CollectionEntry<"writing">;
  /** Wide Angle Life posts: the heading that opens the writing, as HTML. */
  subtitle?: string;
  /** Wide Angle Life posts: the rest of the writing, already turned into HTML. */
  html?: string;
  /** Wide Angle Life posts: the page's id there. */
  id?: string;
  /** Wide Angle Life pages inside a post: the id of the page it's in. */
  parent?: string;
  /** Wide Angle Life posts, when the feed says where publishes are announced. */
  live?: LiveInfo;
}

const FEED: string = process.env.WAL_BLOG_FEED ?? import.meta.env.WAL_BLOG_FEED ?? site.blogFeed;
export const usesFeed = FEED !== "";

const escapeHtml = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
// The words are the author's own, but a "<" in them is text, never markup.
const marked = new Marked({ gfm: true, renderer: { html: ({ text }) => escapeHtml(text) } });

/** What an open post needs to update itself when it's published again (scripts/live-post.ts). */
export interface LiveInfo extends FeedLive {
  feed: string;
  id: string;
  updatedAt: string;
}

interface FeedRead {
  /** The posts: pages directly inside the published page. */
  posts: Post[];
  /** Pages inside posts: they have an address here but aren't listed. */
  inner: Post[];
}

let cached: { at: number; read: FeedRead } | null = null;
const NONE: FeedRead = { posts: [], inner: [] };

const WIP_TITLE_RE = /^\s*(?:\[(?:wip|draft)\]|🚧)\s*|\s*(?:\[(?:wip|draft)\]|\((?:wip|draft)\))\s*$/gi;
const WIP_LINE_RE = /(?:^|\r?\n)\s*wip\s*(?:\r?\n|$)/i;
const WIP_HTML_P_RE = /<p>\s*wip\s*<\/p>/gi;

function parseWip(title: string, markdown: string, html: string) {
  const titleMatch = WIP_TITLE_RE.test(title);
  WIP_TITLE_RE.lastIndex = 0;
  const lineMatch = WIP_LINE_RE.test(markdown);
  const wip = titleMatch || lineMatch;
  const cleanTitle = title.replace(WIP_TITLE_RE, "").trim() || title.trim();
  const cleanHtml = lineMatch ? html.replace(WIP_HTML_P_RE, "") : html;
  return { wip, title: cleanTitle, html: cleanHtml };
}

/** The feed's pages, minus the hidden ones and everything inside them. */
function withoutHidden(pages: FeedPage[]): FeedPage[] {
  const hidden = new Set(site.hiddenPosts);
  let before: number;
  do {
    before = hidden.size;
    for (const p of pages) if (p.parent && hidden.has(p.parent)) hidden.add(p.id);
  } while (hidden.size > before);
  return pages.filter((p) => !hidden.has(p.id));
}

async function readFeed(taken: Set<string>): Promise<FeedRead> {
  if (!usesFeed) return NONE;
  if (cached && Date.now() - cached.at < 30_000) return cached.read;
  try {
    const res = await fetch(FEED, { signal: AbortSignal.timeout(4000) });
    if (!res.ok) throw new Error(`Feed answered ${res.status}`);
    const feed = (await res.json()) as Feed;
    const pages = withoutHidden(feed.pages);
    const slugs = feedSlugs(pages, taken);
    const all = pages.map((p): Post => {
      const rawHtml = localizeLinks(p.html ?? marked.parse(p.markdown, { async: false }), slugs);
      const parsed = parseWip(p.title, p.markdown, rawHtml);
      const { subtitle, body } = p.parent ? { subtitle: undefined, body: parsed.html } : splitSubtitle(parsed.html);
      return {
        id: p.id,
        slug: slugs.get(p.id) as string,
        title: parsed.title,
        date: localDay(new Date(p.created ?? feed.updatedAt ?? Date.now())),
        summary: p.summary || undefined,
        draft: false,
        wip: parsed.wip || site.wipPosts.includes(p.id),
        words: p.markdown.split(/\s+/).length,
        subtitle,
        html: body,
        parent: p.parent ?? undefined,
        ...(feed.live
          ? { live: { ...feed.live, feed: FEED, id: p.id, updatedAt: feed.updatedAt ?? "" } }
          : {}),
      };
    });
    const read = { posts: all.filter((p) => !p.parent), inner: all.filter((p) => p.parent) };
    cached = { at: Date.now(), read };
    return read;
  } catch (e) {
    console.error("Could not read the Wide Angle Life feed:", e);
    // A stumble on their side shouldn't empty this site: show what we last had.
    return cached?.read ?? NONE;
  }
}

async function localPosts(): Promise<Post[]> {
  const files = await getCollection("writing", ({ data }) => import.meta.env.DEV || !data.draft);
  return files.map((entry): Post => ({
    slug: entry.id,
    title: entry.data.title,
    date: entry.data.date,
    summary: entry.data.summary,
    draft: entry.data.draft,
    wip: entry.data.wip,
    words: (entry.body ?? "").split(/\s+/).length,
    entry,
  }));
}

const newestFirst = (a: Post, b: Post) => b.date.valueOf() - a.date.valueOf();

// Drafts show while you're running the site locally and never reach the real site.
export async function getPosts(): Promise<Post[]> {
  const local = await localPosts();
  const { posts } = await readFeed(new Set(local.map((p) => p.slug)));
  return [...local, ...posts].sort(newestFirst);
}

/** A post, or a page inside one, by its address; with the posts before and after it when it's a post. */
export async function getPost(slug: string): Promise<{ post: Post; parent?: Post; newer?: Post; older?: Post } | null> {
  const local = await localPosts();
  const { posts, inner } = await readFeed(new Set(local.map((p) => p.slug)));
  const listed = [...local, ...posts].sort(newestFirst);
  const i = listed.findIndex((p) => p.slug === slug);
  if (i >= 0) return { post: listed[i] as Post, newer: listed[i - 1], older: listed[i + 1] };
  const post = inner.find((p) => p.slug === slug);
  if (!post) return null;
  const byId = new Map([...posts, ...inner].map((p) => [p.id, p]));
  return { post, parent: post.parent ? byId.get(post.parent) : undefined };
}

/** Tell Vercel's edge to keep a page for a minute, and to refresh it in the background after that. */
export function cacheBriefly(response: { headers: Headers }) {
  if (!import.meta.env.DEV) response.headers.set("cache-control", "public, max-age=0, s-maxage=60, stale-while-revalidate=600");
}

/** The calendar day a moment fell on where the author lives, so a post written at 9pm isn't dated tomorrow. */
function localDay(moment: Date) {
  const day = new Intl.DateTimeFormat("en-CA", { timeZone: site.timeZone }).format(moment); // YYYY-MM-DD
  return new Date(`${day}T00:00:00Z`);
}

export const formatDate = (date: Date) =>
  date.toLocaleDateString("en-US", { year: "numeric", month: "long", day: "numeric", timeZone: "UTC" });

export const readingTime = (words: number) => `${Math.max(1, Math.round(words / 230))} min read`;
