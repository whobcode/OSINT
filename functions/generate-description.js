/**
 * Cloudflare Pages Function: AI-generated descriptions for OSINT tools.
 *
 * GET /generate-description?tool=<name>[&category=<path>]
 *   -> { response: string, cached: boolean }
 *
 * Uses Workers AI (Llama 3.1) and caches each result in Workers KV (binding ARF_CACHE)
 * keyed by tool name, so repeat hovers are instant and don't re-bill inference.
 */
const MODEL = "@cf/meta/llama-3.1-8b-instruct";
const CACHE_TTL_SECONDS = 60 * 60 * 24 * 30; // 30 days

export async function onRequest(context) {
  const { request, env } = context;
  const url = new URL(request.url);
  const tool = (url.searchParams.get("tool") || "").trim();
  const category = (url.searchParams.get("category") || "").trim();

  if (!tool) {
    return json({ error: "Name the tool you wish to understand (?tool=...)." }, 400);
  }

  const cacheKey = `desc:${tool.toLowerCase()}`;

  // 1) Serve from KV cache when available.
  if (env.ARF_CACHE) {
    const hit = await env.ARF_CACHE.get(cacheKey);
    if (hit) return json({ response: hit, cached: true });
  }

  // 2) Otherwise generate with Workers AI.
  const messages = [
    {
      role: "system",
      content:
        "You are ivelLevi, a sharp, witty OSINT strategist. Given a tool or resource name, write a concise (2-3 sentence) description explaining what it is and its strategic value for open-source intelligence gathering. No preamble, no markdown headings.",
    },
    {
      role: "user",
      content: category ? `Tool: "${tool}" (category: ${category})` : `Tool: "${tool}"`,
    },
  ];

  try {
    const ai = await env.AI.run(MODEL, { messages, max_tokens: 200 });
    const text = (ai && ai.response ? String(ai.response) : "").trim() ||
      "The oracle is silent on this matter.";

    // 3) Cache for next time (best-effort).
    if (env.ARF_CACHE) {
      context.waitUntil(env.ARF_CACHE.put(cacheKey, text, { expirationTtl: CACHE_TTL_SECONDS }));
    }
    return json({ response: text, cached: false });
  } catch (error) {
    console.error("AI error:", error);
    return json({ error: "The digital ether returned an error. A momentary inconvenience." }, 500);
  }
}

function json(obj, status = 200) {
  return new Response(JSON.stringify(obj), {
    status,
    headers: { "Content-Type": "application/json", "Cache-Control": "no-store" },
  });
}
