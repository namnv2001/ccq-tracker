import { hasSession, isCron } from "./_auth.js";
import { refreshNav } from "./_nav.js";

export default async function handler(req, res) {
  if (!hasSession(req) && !isCron(req)) return res.status(401).json({ error: "Chưa đăng nhập" });
  if (req.method !== "GET" && req.method !== "POST") {
    res.setHeader("Allow", "GET, POST");
    return res.status(405).end();
  }
  res.setHeader("Cache-Control", "no-store");
  try {
    return res.status(200).json(await refreshNav());
  } catch (e) {
    return res.status(502).json({ error: e.message });
  }
}
