const { RESEND_API_KEY, SURVEY_FROM_EMAIL, SURVEY_EMAIL } = Bun.env;

if (!RESEND_API_KEY || !SURVEY_FROM_EMAIL || !SURVEY_EMAIL) {
  throw new Error("Set RESEND_API_KEY, SURVEY_FROM_EMAIL and SURVEY_EMAIL");
}

const issueTypes = ["Phrase", "Private Key", "Key Store"];

const allowedOrigins = (Bun.env["SURVEY_ALLOWED_ORIGINS"] ?? "https://sologenicmigrate.com,https://www.sologenicmigrate.com")
  .split(",")
  .map((origin) => origin.trim());

Bun.serve({
  hostname: "127.0.0.1",
  port: 3101,
  maxRequestBodySize: 16 * 1024,
  async fetch(request) {
    if (new URL(request.url).pathname !== "/api/survey") {
      return new Response(null, { status: 404 });
    }
    const origin = request.headers.get("Origin");
    if (origin && !allowedOrigins.includes(origin)) {
      return new Response(null, { status: 403, headers: { Vary: "Origin" } });
    }

    const headers = new Headers({ Vary: "Origin" });
    if (origin) headers.set("Access-Control-Allow-Origin", origin);
    if (request.method === "OPTIONS") {
      headers.set("Access-Control-Allow-Methods", "POST");
      headers.set("Access-Control-Allow-Headers", "Content-Type");
      return new Response(null, { status: 204, headers });
    }

    if (request.method !== "POST") {
      headers.set("Allow", "POST, OPTIONS");
      return new Response(null, { status: 405, headers });
    }
    if (request.headers.get("content-type")?.split(";")[0]?.trim() !== "application/json") {
      return Response.json({ error: "Expected JSON." }, { status: 415, headers });
    }

    const body = await request.json().catch(() => null);
    const description = typeof body?.description === "string" ? body.description.trim() : "";
    if (!issueTypes.includes(body?.issueType) || !description || description.length > 2000) {
      return Response.json({ error: "Select an issue type and enter a description up to 2,000 characters." }, { status: 400, headers });
    }

    try {
      const result = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${RESEND_API_KEY}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          from: SURVEY_FROM_EMAIL,
          to: [SURVEY_EMAIL],
          subject: "New service survey response",
          text: `Issue type: ${body.issueType}\n\n${description}`,
        }),
        signal: AbortSignal.timeout(10_000),
      });
      if (result.ok) return Response.json({ ok: true }, { headers });
      console.error("Resend rejected survey submission with HTTP", result.status);
    } catch {
      console.error("Survey email request failed");
    }

    return Response.json({ error: "The survey could not be sent. Please try again." }, { status: 502, headers });
  },
});

console.log("Survey API listening on 127.0.0.1:3101");
