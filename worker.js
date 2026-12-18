export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    if (url.pathname === "/api/submissions" && request.method === "POST") {
      if (!env.DB) {
        return Response.json({ ok: false, message: "Submission storage is not configured." }, { status: 503 });
      }

      let body;
      try {
        body = await request.json();
      } catch {
        return Response.json({ ok: false, message: "Invalid submission." }, { status: 400 });
      }

      const type = String(body.type || "").trim();
      const allowedTypes = new Set(["prayer_request", "department_application", "testimony", "membership"]);
      if (!allowedTypes.has(type)) {
        return Response.json({ ok: false, message: "Invalid submission type." }, { status: 400 });
      }

      // Hidden honeypot field: ordinary visitors leave this empty.
      if (String(body.website || "").trim()) {
        return Response.json({ ok: true });
      }

      const payload = body.data && typeof body.data === "object" ? body.data : {};
      if (!Object.keys(payload).length) {
        return Response.json({ ok: false, message: "Please complete the form." }, { status: 400 });
      }

      try {
        await env.DB.prepare(`
          CREATE TABLE IF NOT EXISTS submissions (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            type TEXT NOT NULL,
            payload TEXT NOT NULL,
            created_at TEXT NOT NULL DEFAULT (datetime('now'))
          )
        `).run();

        await env.DB.prepare(
          "INSERT INTO submissions (type, payload) VALUES (?, ?)"
        ).bind(type, JSON.stringify(payload)).run();

        return Response.json({ ok: true, message: "Your submission has been received." });
      } catch (error) {
        return Response.json({ ok: false, message: "We could not save your submission. Please try again later." }, { status: 500 });
      }
    }

    return env.ASSETS.fetch(request);
  },
};
