import type { APIRoute } from "astro";
import { cacheBriefly, formatDate, getPosts } from "../data/posts";

export const prerender = false;

// The command panel reads this to list every post.
export const GET: APIRoute = async () => {
  const posts = await getPosts();
  const response = new Response(JSON.stringify(posts.map((p) => ({ slug: p.slug, title: p.title, date: formatDate(p.date) }))), {
    headers: { "content-type": "application/json; charset=utf-8" },
  });
  cacheBriefly(response);
  return response;
};
