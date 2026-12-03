import { clearCookie } from "./_auth.js";

export default function handler(req, res) {
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return res.status(405).end();
  }
  res.setHeader("Set-Cookie", clearCookie);
  return res.status(204).end();
}
