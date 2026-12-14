import rss from "@astrojs/rss";
import { site } from "../data/site";
import { getPosts } from "../data/posts";

export const prerender = false;

export async function GET(context) {
  const posts = await getPosts();
  const feed = await rss({
    title: site.name,
    description: site.description,
    site: context.site,
    items: posts.map((post) => ({ title: post.title, pubDate: post.date, description: post.summary, link: `/writing/${post.slug}/` })),
  });
  feed.headers.set("cache-control", "public, max-age=0, s-maxage=300, stale-while-revalidate=3600");
  return feed;
}
