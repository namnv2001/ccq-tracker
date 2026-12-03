import { col } from "./_mongo.js";
import { checkPassword, sessionCookie } from "./_auth.js";

const MAX_FAILS = 5;
const LOCK_MS = 15 * 60_000;
// A single global lock: an attacker can lock the admin out for 15 min. Switch to per-IP if that ever happens.
const LOCK_ID = "login";

export default async function handler(req, res) {
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return res.status(405).end();
  }
  const locks = col("auth");
  const lock = await locks.findOne({ _id: LOCK_ID });
  if (lock?.lockedUntil > Date.now()) {
    return res.status(429).json({ error: "Đăng nhập sai quá nhiều lần", lockedUntil: lock.lockedUntil });
  }

  const { user = "", pass = "" } = req.body ?? {};
  if (checkPassword(user, pass)) {
    await locks.deleteOne({ _id: LOCK_ID });
    res.setHeader("Set-Cookie", sessionCookie());
    return res.status(204).end();
  }

  const fails = (lock?.fails ?? 0) + 1;
  const lockedUntil = fails >= MAX_FAILS ? Date.now() + LOCK_MS : null;
  await locks.updateOne({ _id: LOCK_ID }, { $set: { fails: lockedUntil ? 0 : fails, lockedUntil } }, { upsert: true });
  if (lockedUntil) return res.status(429).json({ error: "Đăng nhập sai quá nhiều lần", lockedUntil });
  return res.status(401).json({ error: "Sai tài khoản hoặc mật khẩu" });
}
