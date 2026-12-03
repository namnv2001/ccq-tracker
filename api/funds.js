import { hasSession } from "./_auth.js";
import { fetchProducts } from "./_fmarket.js";

export default async function handler(req, res) {
  if (!hasSession(req)) return res.status(401).json({ error: "Chưa đăng nhập" });
  if (req.method !== "GET") {
    res.setHeader("Allow", "GET");
    return res.status(405).end();
  }
  try {
    const products = await fetchProducts();
    // fmarket's list changes a few times a year at most; let the browser reuse it for an hour.
    res.setHeader("Cache-Control", "private, max-age=3600");
    return res.status(200).json(products.filter((p) => p.code).sort((a, b) => a.code.localeCompare(b.code)));
  } catch (e) {
    return res.status(502).json({ error: `Không lấy được danh sách quỹ từ fmarket: ${e.message}` });
  }
}
