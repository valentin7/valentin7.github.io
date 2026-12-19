import type { APIRoute } from "astro";

export const prerender = false;

interface FeedbackBody {
  slug?: string;
  title?: string;
  kind?: "plus_one" | "note";
  message?: string;
  contact?: string;
}

const getSupabaseConfig = () => {
  const url = (process.env.SUPABASE_URL ?? import.meta.env.SUPABASE_URL ?? "").replace(/\/$/, "");
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY ?? import.meta.env.SUPABASE_SERVICE_ROLE_KEY ?? "";
  return url && key ? { url, key } : null;
};

const json = (data: unknown, status = 200) =>
  new Response(JSON.stringify(data), {
    status,
    headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" },
  });

export const GET: APIRoute = async ({ url }) => {
  const slug = url.searchParams.get("slug")?.trim().slice(0, 120);
  if (!slug) return json({ error: "Missing slug" }, 400);

  const cfg = getSupabaseConfig();
  if (!cfg) return json({ configured: false, count: null });

  try {
    const res = await fetch(
      `${cfg.url}/rest/v1/post_feedback?select=id&slug=eq.${encodeURIComponent(slug)}&kind=eq.plus_one`,
      {
        headers: {
          apikey: cfg.key,
          Authorization: `Bearer ${cfg.key}`,
          Prefer: "count=exact",
          Range: "0-0",
        },
        signal: AbortSignal.timeout(4000),
      },
    );
    if (!res.ok) throw new Error(`Supabase answered ${res.status}`);
    const range = res.headers.get("content-range") ?? "";
    const total = Number(range.split("/")[1]);
    return json({ configured: true, count: Number.isFinite(total) ? total : 0 });
  } catch (e) {
    console.error("Feedback GET error:", e);
    return json({ configured: true, count: null });
  }
};

export const POST: APIRoute = async ({ request }) => {
  let body: FeedbackBody;
  try {
    body = (await request.json()) as FeedbackBody;
  } catch {
    return json({ error: "Invalid JSON" }, 400);
  }

  const slug = body.slug?.trim().slice(0, 120);
  const title = body.title?.trim().slice(0, 200) || null;
  const kind = body.kind === "note" ? "note" : "plus_one";
  const message = body.message?.trim().slice(0, 2000) || null;
  const contact = body.contact?.trim().slice(0, 200) || null;

  if (!slug) return json({ error: "Missing slug" }, 400);
  if (kind === "note" && !message) return json({ error: "Empty note" }, 400);

  const cfg = getSupabaseConfig();
  if (!cfg) return json({ ok: true, configured: false });

  try {
    const res = await fetch(`${cfg.url}/rest/v1/post_feedback`, {
      method: "POST",
      headers: {
        apikey: cfg.key,
        Authorization: `Bearer ${cfg.key}`,
        "content-type": "application/json",
        Prefer: "return=minimal",
      },
      body: JSON.stringify({ slug, title, kind, message, contact }),
      signal: AbortSignal.timeout(4000),
    });
    if (!res.ok) throw new Error(`Supabase answered ${res.status}`);
    return json({ ok: true, configured: true });
  } catch (e) {
    console.error("Feedback POST error:", e);
    return json({ error: "Could not save feedback" }, 502);
  }
};
