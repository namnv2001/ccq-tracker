import { hasSession } from "./_auth.js";
import { fetchHoldings } from "./_fmarket.js";

export default async function handler(req, res) {
  if (!hasSession(req)) return res.status(401).json({ error: "Chưa đăng nhập" });
  if (req.method !== "GET") {
    res.setHeader("Allow", "GET");
    return res.status(405).end();
  }
  const ids = String(req.query.ids ?? "").split(",").map(Number).filter((n) => Number.isInteger(n) && n > 0).slice(0, 50);
  const results = await Promise.allSettled(ids.map(fetchHoldings));
  const out = {};
  ids.forEach((id, i) => {
    out[id] = results[i].status === "fulfilled" ? results[i].value : { error: results[i].reason.message };
  });
  // fmarket refreshes holdings from monthly/quarterly reports.
  res.setHeader("Cache-Control", "private, max-age=3600");
  return res.status(200).json(out);
}
