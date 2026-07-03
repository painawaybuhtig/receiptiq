// Cloudflare Worker: POST an image/PDF of a receipt, get back structured JSON.
// Deploy with: wrangler deploy (free tier covers generous request volume)

export default {
  async fetch(request, env) {
    if (request.method !== "POST") {
      return json({ error: "POST an image or PDF as the request body." }, 405);
    }

    const apiKey = request.headers.get("x-api-key");
    if (!apiKey) return json({ error: "Missing x-api-key header." }, 401);

    // 1. Validate API key + rate limit against Supabase (left as a TODO wire-up —
    //    fetch from `${env.SUPABASE_URL}/rest/v1/api_keys?key_hash=eq.<hash>`).

    const contentType = request.headers.get("content-type") || "image/jpeg";
    const bytes = await request.arrayBuffer();
    const base64 = arrayBufferToBase64(bytes);

    const start = Date.now();

    const claudeRes = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "x-api-key": env.ANTHROPIC_API_KEY,
        "anthropic-version": "2023-06-01",
      },
      body: JSON.stringify({
        model: "claude-haiku-4-5-20251001",
        max_tokens: 600,
        system: `Extract structured data from this receipt/invoice image. Respond ONLY as JSON:
{"merchant": "", "date": "YYYY-MM-DD", "total": 0.00, "currency": "", "line_items": [{"description":"","amount":0.00}], "tax": 0.00}
If a field is unreadable, use null. No commentary.`,
        messages: [
          {
            role: "user",
            content: [
              { type: "image", source: { type: "base64", media_type: contentType, data: base64 } },
              { type: "text", text: "Extract the receipt data." },
            ],
          },
        ],
      }),
    });

    const latency = Date.now() - start;

    if (!claudeRes.ok) {
      return json({ error: "extraction_failed" }, 502);
    }

    const data = await claudeRes.json();
    const text = data.content.map((b) => b.text || "").join("");

    let parsed;
    try {
      parsed = JSON.parse(text.replace(/```json|```/g, "").trim());
    } catch {
      return json({ error: "could_not_parse_receipt" }, 422);
    }

    // 2. Log this request + latency to Supabase `extraction_requests` for the dashboard/finance agent.

    return json({ ...parsed, _meta: { latency_ms: latency } });
  },
};

function arrayBufferToBase64(buffer) {
  let binary = "";
  const bytes = new Uint8Array(buffer);
  for (let i = 0; i < bytes.byteLength; i++) binary += String.fromCharCode(bytes[i]);
  return btoa(binary);
}

function json(obj, status = 200) {
  return new Response(JSON.stringify(obj), {
    status,
    headers: { "content-type": "application/json" },
  });
}
