import { scryptSync, timingSafeEqual, createHmac, randomBytes } from "node:crypto";

const SESSION_DAYS = 30;
const COOKIE = "ccq_session";

const sign = (exp) => createHmac("sha256", process.env.SESSION_SECRET).update(String(exp)).digest("base64url");
const same = (a, b) => a.length === b.length && timingSafeEqual(Buffer.from(a), Buffer.from(b));

export function checkPassword(user, pass) {
  const [salt, hash] = process.env.ADMIN_PASS_HASH.split(":");
  const got = scryptSync(String(pass), salt, 64).toString("hex");
  // `&` not `&&`: always compare both so response time doesn't reveal whether the username was right.
  return Boolean(same(String(user), process.env.ADMIN_USER) & same(got, hash));
}

export function sessionCookie() {
  const exp = Date.now() + SESSION_DAYS * 86400_000;
  return `${COOKIE}=${exp}.${sign(exp)}; HttpOnly; Secure; SameSite=Strict; Path=/; Max-Age=${SESSION_DAYS * 86400}`;
}

export const clearCookie = `${COOKIE}=; HttpOnly; Secure; SameSite=Strict; Path=/; Max-Age=0`;

export function hasSession(req) {
  const m = new RegExp(`(?:^|;\\s*)${COOKIE}=(\\d+)\\.([\\w-]+)`).exec(req.headers.cookie ?? "");
  return !!m && Number(m[1]) > Date.now() && same(m[2], sign(m[1]));
}

export function isCron(req) {
  const secret = process.env.CRON_SECRET;
  return !!secret && same(String(req.headers.authorization ?? ""), `Bearer ${secret}`);
}

export const hashPassword = (pass, salt = randomBytes(16).toString("hex")) =>
  `${salt}:${scryptSync(pass, salt, 64).toString("hex")}`;
