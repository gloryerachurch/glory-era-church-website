const ALLOWED_TYPES = new Set(["prayer_request", "department_application", "testimony", "membership", "booking_request"]);
const json = (body, status = 200) => Response.json(body, { status, headers: { "Cache-Control": "no-store" } });
async function ensureTable(db) {
  await db.prepare(`
    CREATE TABLE IF NOT EXISTS submissions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      type TEXT NOT NULL,
      payload TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'new',
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    )
  `).run();
}
function authorized(request, env) {
  const token = request.headers.get("Authorization") || "";
  return Boolean(env.ADMIN_TOKEN && token === `Bearer ${env.ADMIN_TOKEN}`);
}
export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname.startsWith("/api/")) {
      if (!env.DB) return json({ ok: false, message: "Submission storage is not configured." }, 503);
      if (url.pathname === "/api/submissions" && request.method === "POST") {
        let body;
        try { body = await request.json(); } catch { return json({ ok: false, message: "Invalid submission." }, 400); }
        const type = String(body.type || "").trim();
        if (!ALLOWED_TYPES.has(type)) return json({ ok: false, message: "Invalid submission type." }, 400);
        if (String(body.website || "").trim()) return json({ ok: true });
        const payload = body.data && typeof body.data === "object" && !Array.isArray(body.data) ? body.data : {};
        const serialized = JSON.stringify(payload);
        if (serialized.length < 10 || serialized.length > 20000) return json({ ok: false, message: "Please check your form and try again." }, 400);
        const requiredByType = {
          prayer_request: ["name", "email", "prayer_request"],
          department_application: ["name", "phone", "email", "department", "skills"],
          testimony: ["name", "email", "category", "testimony", "review_consent"],
          membership: ["name", "phone", "email", "country", "city_state", "membership_category"],
          booking_request: ["organiser", "contact_name", "phone", "email", "event_name", "event_type", "theme_and_role", "event_date", "event_time", "venue", "city_state", "country", "expected_attendance", "engagement_format", "accuracy_consent"]
        };
        const required = requiredByType[type];
        if (required.some(key => !String(payload[key] || "").trim())) return json({ ok: false, message: "Please complete all required fields." }, 400);
        try {
          await ensureTable(env.DB);
          await env.DB.prepare("INSERT INTO submissions (type, payload) VALUES (?, ?)").bind(type, serialized).run();
          return json({ ok: true, message: "Your submission has been received." });
        } catch (error) {
          return json({ ok: false, message: "We could not save your submission. Please try again later." }, 500);
        }
      }
      if (url.pathname === "/api/admin/submissions" && request.method === "GET") {
        if (!authorized(request, env)) return json({ ok: false, message: "Administrator access required." }, 401);
        try {
          await ensureTable(env.DB);
          const rows = await env.DB.prepare("SELECT id, type, payload, status, created_at FROM submissions ORDER BY id DESC LIMIT 200").all();
          return json({ ok: true, submissions: rows.results || [] });
        } catch (error) { return json({ ok: false, message: "Could not load submissions." }, 500); }
      }
      const statusMatch = url.pathname.match(/^\/api\/admin\/submissions\/(\d+)$/);
      if (statusMatch && request.method === "PATCH") {
        if (!authorized(request, env)) return json({ ok: false, message: "Administrator access required." }, 401);
        let body;
        try { body = await request.json(); } catch { return json({ ok: false, message: "Invalid update." }, 400); }
        if (!["new", "reviewed", "published", "archived"].includes(body.status)) return json({ ok: false, message: "Invalid status." }, 400);
        try {
          await ensureTable(env.DB);
          await env.DB.prepare("UPDATE submissions SET status = ?, updated_at = datetime('now') WHERE id = ?").bind(body.status, Number(statusMatch[1])).run();
          return json({ ok: true });
        } catch (error) { return json({ ok: false, message: "Could not update submission." }, 500); }
      }
      return json({ ok: false, message: "Not found." }, 404);
    }
    return env.ASSETS.fetch(request);
  },
};
