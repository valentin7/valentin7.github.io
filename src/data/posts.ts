import { site } from "./site";
import { type CollectionEntry, getCollection } from "astro:content";
import { Marked } from "marked";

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
  words: number;
  entry?: CollectionEntry<"writing">;
  /** Wide Angle Life posts: the writing, already turned into HTML. */
  html?: string;
}

interface FeedPage { id: string; title: string; parent: string | null; created?: string; summary: string; markdown: string }
interface Feed { updatedAt?: string; pages: FeedPage[] }

const FEED: string = process.env.WAL_BLOG_FEED ?? import.meta.env.WAL_BLOG_FEED ?? site.blogFeed;
export const usesFeed = FEED !== "";

const escapeHtml = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
// The words are the author's own, but a "<" in them is text, never markup.
const marked = new Marked({ gfm: true, renderer: { html: ({ text }) => escapeHtml(text) } });

const slugify = (s: string) =>
  s.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

let cached: { at: number; posts: Post[] } | null = null;

async function feedPosts(): Promise<Post[]> {
  if (!usesFeed) return [];
  if (cached && Date.now() - cached.at < 30_000) return cached.posts;
  try {
    const res = await fetch(FEED, { signal: AbortSignal.timeout(4000) });
    if (!res.ok) throw new Error(`Feed answered ${res.status}`);
    const feed = (await res.json()) as Feed;
    const seen = new Set<string>();
    const posts = feed.pages
      .filter((p) => p.parent === null)
      .map((p): Post => {
        let slug = slugify(p.title) || p.id.toLowerCase();
        if (seen.has(slug)) slug = `${slug}-${slugify(p.id).slice(0, 6)}`;
        seen.add(slug);
        return {
          slug,
          title: p.title,
          date: localDay(new Date(p.created ?? feed.updatedAt ?? Date.now())),
          summary: p.summary || undefined,
          draft: false,
          words: p.markdown.split(/\s+/).length,
          html: marked.parse(p.markdown, { async: false }),
        };
      });
    cached = { at: Date.now(), posts };
    return posts;
  } catch (e) {
    console.error("Could not read the Wide Angle Life feed:", e);
    // A stumble on their side shouldn't empty this site: show what we last had.
    return cached?.posts ?? [];
  }
}

// Drafts show while you're running the site locally and never reach the real site.
export async function getPosts(): Promise<Post[]> {
  const files = await getCollection("writing", ({ data }) => import.meta.env.DEV || !data.draft);
  const local = files.map((entry): Post => ({
    slug: entry.id,
    title: entry.data.title,
    date: entry.data.date,
    summary: entry.data.summary,
    draft: entry.data.draft,
    words: (entry.body ?? "").split(/\s+/).length,
    entry,
  }));
  const taken = new Set(local.map((p) => p.slug));
  const all = [...local, ...(await feedPosts()).filter((p) => !taken.has(p.slug))];
  return all.sort((a, b) => b.date.valueOf() - a.date.valueOf());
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
