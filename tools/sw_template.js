/* Void Ace offline cache. Made by tools/mksw.py from tools/sw_template.js: change the template, not this file.
   It keeps the game page and every game file on the device, so the game opens and plays with no connection.
   - Each file is stored under its address plus a fingerprint of its contents (FILES). A new build ships a new copy of this
     file with new fingerprints; it fetches only the files that changed, then takes over, so the page and its files always match.
   - A file is stored only if its contents match the fingerprint, so a half-finished upload on the site can never be kept.
   - Music is played by the browser in slices (Range requests); slices are cut from the stored copy.
   - Anything that goes wrong falls back to a plain network request. */
const NAME = '__NAME__', OLD = __OLD__, PAGE_HASH = '__PAGE_HASH__', FILES = __FILES__;
const BASE = new URL('./', self.location).href, PAGE_PATH = new URL(BASE).pathname, PAGE_URL = BASE + 'index.html';
const ABS = new Map(); for (const k in FILES) ABS.set(new URL(k, BASE).href, FILES[k]);
ABS.set(PAGE_URL, PAGE_HASH);
const keyOf = (u, h) => u + '?h=' + h;
const hex = b => [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join('');

// fetch one file fresh from the site and store it, but only if it is the file this build expects
async function put(c, u) {
  const res = await fetch(u, { cache: 'no-cache' }); if (!res.ok || res.status !== 200) throw new Error(u + ' ' + res.status);
  const buf = await res.clone().arrayBuffer(), h = hex(await crypto.subtle.digest('SHA-1', buf)).slice(0, 12);
  if (h === ABS.get(u)) await c.put(keyOf(u, h), new Response(buf, { status: 200, headers: { 'Content-Type': res.headers.get('Content-Type') || 'application/octet-stream', 'Content-Length': String(buf.byteLength) } }));
  return { res, ok: h === ABS.get(u) };
}
let filling = null;
async function tell(done, total) { for (const cl of await self.clients.matchAll({ includeUncontrolled: true })) cl.postMessage({ t: 'offline', done, total }) }
// store every file that is not stored yet, three at a time; tells the page how far along it is
function fill() {
  return filling || (filling = (async () => {
    const c = await caches.open(NAME), have = new Set((await c.keys()).map(r => r.url)), all = [...ABS.keys()];
    const need = all.filter(u => !have.has(keyOf(u, ABS.get(u)))); let done = all.length - need.length, bad = 0;
    await tell(done, all.length);
    const work = async () => { for (let u; (u = need.pop());) { try { const r = await put(c, u); if (r.ok) done++; else bad++ } catch (e) { bad++ } if (done % 4 === 0 || !need.length) await tell(done, all.length) } };
    await Promise.all([work(), work(), work()]);
    await tell(done, all.length);
    return !bad;
  })().finally(() => { filling = null }));
}

self.addEventListener('install', e => e.waitUntil((async () => {
  const c = await caches.open(NAME), first = !(await c.keys()).length;
  if (first) { const r = await put(c, PAGE_URL); if (!r.ok) throw new Error('page does not match this build yet') } // first visit: just the page; the files follow in the background
  else if (!(await fill())) throw new Error('could not fetch every changed file'); // an update: everything that changed, or the old build stays
  if (first) await self.skipWaiting(); // an update waits until the page says the player is not in flight
})()));
// taking over: the older build's copies of changed files go now (an update only gets here once its full set is stored)
self.addEventListener('activate', e => e.waitUntil((async () => {
  for (const n of OLD) await caches.delete(n);
  const c = await caches.open(NAME); for (const r of await c.keys()) { const u = r.url.split('?h=')[0]; if (keyOf(u, ABS.get(u)) !== r.url) await c.delete(r) }
  await self.clients.claim();
})()));
self.addEventListener('message', e => { const m = e.data || {}; if (m.t === 'fill') e.waitUntil(fill()); if (m.t === 'takeover') self.skipWaiting() });

async function slice(res, range) {
  const m = /^bytes=(\d*)-(\d*)$/.exec(range.trim()); if (!m || (m[1] === '' && m[2] === '')) return res;
  const buf = await res.arrayBuffer(), n = buf.byteLength;
  let s = m[1] === '' ? Math.max(0, n - +m[2]) : +m[1], en = m[1] === '' || m[2] === '' ? n - 1 : Math.min(+m[2], n - 1);
  if (s >= n || s > en) return new Response(null, { status: 416, headers: { 'Content-Range': 'bytes */' + n } });
  return new Response(buf.slice(s, en + 1), { status: 206, statusText: 'Partial Content', headers: { 'Content-Type': res.headers.get('Content-Type') || 'application/octet-stream', 'Content-Range': 'bytes ' + s + '-' + en + '/' + n, 'Content-Length': String(en - s + 1), 'Accept-Ranges': 'bytes' } });
}
async function serve(req, u) {
  try {
    const c = await caches.open(NAME); let res = await c.match(keyOf(u, ABS.get(u)));
    if (!res) { const r = await put(c, u); res = r.res } // not stored yet: straight from the site, and kept if it is the right file
    const range = req.headers.get('range');
    return range ? await slice(res, range) : res;
  } catch (e) { return fetch(req) }
}
self.addEventListener('fetch', e => {
  const r = e.request; if (r.method !== 'GET' || r.cache === 'no-store') return;
  const url = new URL(r.url); if (url.origin !== self.location.origin) return;
  let u = url.origin + url.pathname;
  if (r.mode === 'navigate') { if (url.pathname !== PAGE_PATH && u !== PAGE_URL) return; u = PAGE_URL }
  if (!ABS.has(u)) return;
  e.respondWith(serve(r, u));
});
