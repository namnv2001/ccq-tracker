import { test, mock } from "node:test";
import assert from "node:assert/strict";

function fakeCollection() {
  const docs = new Map<string, any>();
  const matches = (d: any, q: any) => d && Object.entries(q).every(([k, v]) => d[k] === v);
  return {
    docs,
    async findOne(q: any) { const d = docs.get(q._id); return matches(d, q) ? structuredClone(d) : null; },
    async replaceOne(q: any, doc: any) {
      if (!matches(docs.get(q._id), q)) return { matchedCount: 0 };
      docs.set(q._id, { _id: q._id, ...doc });
      return { matchedCount: 1 };
    },
    async updateOne(q: any, u: any) { docs.set(q._id, { ...docs.get(q._id), _id: q._id, ...u.$set }); },
    async deleteOne(q: any) { docs.delete(q._id); },
  };
}

const collections: Record<string, ReturnType<typeof fakeCollection>> = {};
mock.module("../api/_mongo.js", {
  namedExports: { PORTFOLIO_ID: "portfolio", col: (n: string) => (collections[n] ??= fakeCollection()) },
});

process.env.ADMIN_USER = "admin";
process.env.SESSION_SECRET = "s";
const auth = await import("../api/_auth.js");
process.env.ADMIN_PASS_HASH = auth.hashPassword("pw");
const { default: dbHandler } = await import("../api/db.js");
const { default: loginHandler } = await import("../api/login.js");

function call(handler: Function, req: any) {
  const res: any = { headers: {} as Record<string, string> };
  res.setHeader = (k: string, v: string) => { res.headers[k] = v; };
  res.status = (c: number) => { res.code = c; return res; };
  res.json = (b: any) => { res.body = b; return res; };
  res.end = () => res;
  return Promise.resolve(handler({ headers: {}, ...req }, res)).then(() => res);
}

const emptyDb = { funds: [], transactions: [], nav: {}, fees: {} };

test("api/db: chưa đăng nhập 401; PUT đúng version thì lưu, sai version thì 409", async () => {
  collections.portfolio = fakeCollection();
  collections.portfolio.docs.set("portfolio", { _id: "portfolio", ...emptyDb, version: 1 });

  assert.equal((await call(dbHandler, { method: "GET" })).code, 401);

  const cookie = auth.sessionCookie().split(";")[0];
  const get = await call(dbHandler, { method: "GET", headers: { cookie } });
  assert.deepEqual(get.body, { db: emptyDb, version: 1 });

  const next = { ...emptyDb, transactions: [{ id: 1 }] };
  const put = await call(dbHandler, { method: "PUT", headers: { cookie }, body: { db: next, version: 1 } });
  assert.deepEqual([put.code, put.body], [200, { version: 2 }]);

  const stale = await call(dbHandler, { method: "PUT", headers: { cookie }, body: { db: emptyDb, version: 1 } });
  assert.equal(stale.code, 409);
  assert.deepEqual(collections.portfolio.docs.get("portfolio").transactions, [{ id: 1 }]);

  const bad = await call(dbHandler, { method: "PUT", headers: { cookie }, body: { db: { funds: [] }, version: 2 } });
  assert.equal(bad.code, 400);
});

test("api/login: đúng thì set cookie; sai 5 lần thì khoá, kể cả mật khẩu đúng", async () => {
  collections.auth = fakeCollection();
  const ok = await call(loginHandler, { method: "POST", body: { user: "admin", pass: "pw" } });
  assert.equal(ok.code, 204);
  assert.equal(auth.hasSession({ headers: { cookie: ok.headers["Set-Cookie"].split(";")[0] } }), true);

  for (let i = 1; i <= 4; i++) {
    assert.equal((await call(loginHandler, { method: "POST", body: { user: "admin", pass: "x" } })).code, 401);
  }
  const fifth = await call(loginHandler, { method: "POST", body: { user: "admin", pass: "x" } });
  assert.equal(fifth.code, 429);
  assert.ok(fifth.body.lockedUntil > Date.now());

  const locked = await call(loginHandler, { method: "POST", body: { user: "admin", pass: "pw" } });
  assert.equal(locked.code, 429);
  assert.equal(locked.headers["Set-Cookie"], undefined);
});
