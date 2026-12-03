import { test } from "node:test";
import assert from "node:assert/strict";

process.env.ADMIN_USER = "admin";
process.env.SESSION_SECRET = "test-secret";
process.env.CRON_SECRET = "cron-secret";
const auth = await import("../api/_auth.js");
process.env.ADMIN_PASS_HASH = auth.hashPassword("đúng-mật-khẩu");

const reqWith = (headers: Record<string, string>) => ({ headers });
const cookieOf = (setCookie: string) => setCookie.split(";")[0];

test("checkPassword chỉ nhận đúng cả user lẫn pass", () => {
  assert.equal(auth.checkPassword("admin", "đúng-mật-khẩu"), true);
  assert.equal(auth.checkPassword("admin", "sai"), false);
  assert.equal(auth.checkPassword("admin2", "đúng-mật-khẩu"), false);
  assert.equal(auth.checkPassword("", ""), false);
});

test("cookie phiên hợp lệ; sửa chữ ký, sửa hạn hoặc đổi secret đều bị từ chối", () => {
  const cookie = cookieOf(auth.sessionCookie());
  assert.equal(auth.hasSession(reqWith({ cookie })), true);
  assert.equal(auth.hasSession(reqWith({ cookie: `other=1; ${cookie}` })), true);
  assert.equal(auth.hasSession(reqWith({})), false);

  const [, exp, sig] = /=(\d+)\.(.+)/.exec(cookie)!;
  assert.equal(auth.hasSession(reqWith({ cookie: `ccq_session=${exp}.${sig.slice(0, -1)}x` })), false);
  assert.equal(auth.hasSession(reqWith({ cookie: `ccq_session=${Number(exp) + 1}.${sig}` })), false);

  process.env.SESSION_SECRET = "rotated";
  assert.equal(auth.hasSession(reqWith({ cookie })), false);
  process.env.SESSION_SECRET = "test-secret";
});

test("cookie hết hạn bị từ chối", (t) => {
  const cookie = cookieOf(auth.sessionCookie());
  t.mock.timers.enable({ apis: ["Date"], now: Date.now() + 31 * 86400_000 });
  assert.equal(auth.hasSession(reqWith({ cookie })), false);
});

test("isCron chỉ nhận đúng Bearer CRON_SECRET", () => {
  assert.equal(auth.isCron(reqWith({ authorization: "Bearer cron-secret" })), true);
  assert.equal(auth.isCron(reqWith({ authorization: "Bearer nope" })), false);
  assert.equal(auth.isCron(reqWith({})), false);
});
