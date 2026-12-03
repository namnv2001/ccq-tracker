export async function api(path, { body, ...opts } = {}) {
  const r = await fetch(`/api/${path}`, {
    ...opts,
    cache: "no-store",
    headers: body === undefined ? undefined : { "Content-Type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const data = r.status === 204 ? null : await r.json().catch(() => ({}));
  if (r.ok) return data;
  const e = new Error(data?.error || `HTTP ${r.status}`);
  e.status = r.status;
  e.data = data;
  throw e;
}
