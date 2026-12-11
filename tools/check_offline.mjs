// Runs the offline cache worker (next/sw.js) through a pretend browser: first visit, background copy, playing with no
// connection (page, scripts, models, music slices), an update, and files that fail part-way. No browser needed.
// Usage: node tools/check_offline.mjs .   (after tools/stage.sh). Prints one line per check; "FAIL" lines are problems.
import fs from 'fs'; import path from 'path'; import vm from 'vm'; import { webcrypto } from 'crypto';
const root = process.argv[2], ORIGIN = 'https://site.test', PREFIX = '/void-ace/';
const stores = new Map(); let net = true, fetched = [];
const mime = p => p.endsWith('.html') ? 'text/html; charset=utf-8' : p.endsWith('.js') ? 'text/javascript' : p.endsWith('.json') ? 'application/json' : p.endsWith('.mp3') ? 'audio/mpeg' : p.endsWith('.wasm') ? 'application/wasm' : 'application/octet-stream';
const overrides = new Map();
async function netFetch(req, opt) {
  const url = typeof req === 'string' ? req : req.url; if (!net) throw new TypeError('offline');
  const u = new URL(url); let p = u.pathname; if (!p.startsWith(PREFIX)) return new Response('no', { status: 404 }); p = p.slice(PREFIX.length); if (p.endsWith('/') || p === '') p += 'index.html';
  fetched.push(p);
  const f = path.join(root, p); if (overrides.has(p)) return new Response(overrides.get(p), { status: 200, headers: { 'Content-Type': mime(p) } });
  if (!fs.existsSync(f)) return new Response('no', { status: 404 });
  return new Response(fs.readFileSync(f), { status: 200, headers: { 'Content-Type': mime(p) } });
}
class Cache { constructor() { this.m = new Map() } async keys() { return [...this.m.keys()].map(url => ({ url })) } async match(k) { const r = this.m.get(typeof k === 'string' ? k : k.url); return r ? r.clone() : undefined } async put(k, r) { this.m.set(k, r) } async delete(k) { return this.m.delete(typeof k === 'string' ? k : k.url) } }
const caches = { async open(n) { if (!stores.has(n)) stores.set(n, new Cache()); return stores.get(n) }, async delete(n) { return stores.delete(n) } };
function boot(swPath) {
  const L = {}, msgs = [];
  const self = { location: new URL(ORIGIN + PREFIX + 'next/sw.js'), addEventListener: (t, f) => { L[t] = f }, skipWaiting: async () => { self.skipped = true }, clients: { matchAll: async () => [{ postMessage: m => msgs.push(m) }], claim: async () => { } } };
  const ctx = vm.createContext({ self, caches, fetch: netFetch, crypto: webcrypto, URL, Response, Headers, Map, Set, Promise, Math, String, Error, Uint8Array, console, location: self.location });
  vm.runInContext(fs.readFileSync(swPath, 'utf8'), ctx);
  const ev = async (t, extra = {}) => { let p = Promise.resolve(); const e = { waitUntil: x => { p = x }, ...extra }; L[t](e); await p };
  const get = async (url, o = {}) => { let out = null; const req = { url, method: 'GET', mode: o.mode || 'cors', cache: 'default', headers: new Headers(o.headers || {}) }; L.fetch({ request: req, respondWith: p => { out = p } }); return out ? await out : null };
  return { self, ev, get, msgs };
}
const A = (c, m) => { if (!c) { console.log('FAIL', m); process.exitCode = 1 } else console.log('ok  ', m) };
const B = ORIGIN + PREFIX;
// 1. first install: only the page is stored, worker takes over at once
let w = boot(path.join(root, 'next/sw.js')); await w.ev('install'); await w.ev('activate');
let c = stores.get('void-ace-next'); A(c.m.size === 1 && w.self.skipped, 'first install stores the page only and takes over');
// 2. a file asked for before the fill is served from the site and kept
fetched = []; let r = await w.get(B + 'models/' + fs.readdirSync(path.join(root, 'models'))[0]); A(r && r.status === 200 && c.m.size === 2, 'a file asked for early is served and stored');
// 3. background fill stores everything and reports progress
await w.ev('message', { data: { t: 'fill' } }); const last = w.msgs[w.msgs.length - 1]; A(last.done === last.total && c.m.size === last.total, 'fill stores all ' + last.total + ' files');
// 4. offline: page (with a query and hash-free address), a module, a model and a music slice all come from the store
net = false;
r = await w.get(B + 'next/?dev=ipad-mini-6', { mode: 'navigate' }); A(r && r.status === 200 && /text\/html/.test(r.headers.get('content-type')) && (await r.text()).includes('<title>'), 'offline: page opens');
r = await w.get(B + 'next/index.html', { mode: 'navigate' }); A(r && r.status === 200, 'offline: page opens by its file name');
r = await w.get(B + 'lib/three.module.min.js'); A(r && r.status === 200 && /javascript/.test(r.headers.get('content-type')), 'offline: three.js served as a script');
r = await w.get(B + 'music/holst-mars.mp3', { headers: { range: 'bytes=0-1' } }); A(r && r.status === 206 && (await r.arrayBuffer()).byteLength === 2 && /^bytes 0-1\/\d+$/.test(r.headers.get('content-range')), 'offline: music slice 0-1');
const n = fs.statSync(path.join(root, 'music/holst-mars.mp3')).size;
r = await w.get(B + 'music/holst-mars.mp3', { headers: { range: 'bytes=1000-' } }); A(r.status === 206 && (await r.arrayBuffer()).byteLength === n - 1000, 'offline: music slice to the end');
r = await w.get(B + 'music/holst-mars.mp3', { headers: { range: 'bytes=-500' } }); A(r.status === 206 && (await r.arrayBuffer()).byteLength === 500, 'offline: music last 500 bytes');
r = await w.get(B + 'music/holst-mars.mp3', { headers: { range: 'bytes=' + (n + 5) + '-' } }); A(r.status === 416, 'offline: slice past the end is refused');
r = await w.get(B + 'next/ui.html', { mode: 'navigate' }); A(r === null, 'the layout page is left to the network');
r = await w.get(B + 'index.html', { mode: 'navigate' }); A(r === null, 'the public page is left alone by the test worker');
r = await w.get(B + 'sfx/nope.mp3'); A(r === null, 'an unknown file is left to the network');
// 5. an update: one sound and the page change; the new worker fetches only those, and the old copies stay until it takes over
net = true; const snd = 'sfx/' + fs.readdirSync(path.join(root, 'sfx'))[0];
let sw2 = fs.readFileSync(path.join(root, 'next/sw.js'), 'utf8');
const newSnd = Buffer.concat([fs.readFileSync(path.join(root, snd)), Buffer.from('x')]), newPage = Buffer.from(fs.readFileSync(path.join(root, 'next/index.html'), 'utf8') + '<!-- v2 -->');
const fp = async b => Buffer.from(await webcrypto.subtle.digest('SHA-1', b)).toString('hex').slice(0, 12);
const oldSndH = sw2.match(new RegExp('"\\.\\./' + snd.replace(/[.]/g, '\\.') + '":"([0-9a-f]+)"'))[1], oldPageH = sw2.match(/PAGE_HASH = '([0-9a-f]+)'/)[1];
sw2 = sw2.replace('"../' + snd + '":"' + oldSndH + '"', '"../' + snd + '":"' + await fp(newSnd) + '"').replace("PAGE_HASH = '" + oldPageH + "'", "PAGE_HASH = '" + await fp(newPage) + "'");
fs.writeFileSync('/tmp/sw2.js', sw2);
// 5a. the site has not caught up yet (still serves the old files): the update must refuse to install
let w2 = boot('/tmp/sw2.js'); let failed = false; try { await w2.ev('install') } catch (e) { failed = true } A(failed && c.m.size === last.total, 'update refuses to install while the site still serves old files');
// 5b. site caught up
overrides.set(snd, newSnd); overrides.set('next/index.html', newPage); fetched = [];
w2 = boot('/tmp/sw2.js'); await w2.ev('install'); A(fetched.length === 2 && c.m.size === last.total + 2 && !w2.self.skipped, 'update fetches only the 2 changed files and waits: fetched ' + fetched.join(', '));
net = false; r = await w.get(B + 'next/', { mode: 'navigate' }); A(!(await r.text()).includes('<!-- v2 -->'), 'old worker still serves the old page while the update waits');
await w2.ev('activate'); A(c.m.size === last.total, 'after taking over, the old copies are gone');
r = await w2.get(B + 'next/', { mode: 'navigate' }); A((await r.text()).includes('<!-- v2 -->'), 'new worker serves the new page offline');
r = await w2.get(B + snd); A((await r.arrayBuffer()).byteLength === newSnd.length, 'new worker serves the new sound offline');
// 6. offline first install fails cleanly
stores.clear(); overrides.clear(); let w3 = boot(path.join(root, 'next/sw.js')); failed = false; try { await w3.ev('install') } catch (e) { failed = true } A(failed, 'no connection on first visit: nothing is installed');
// 7. a file that fails mid-fill leaves the fill unfinished and it can be run again
net = true; stores.clear(); w3 = boot(path.join(root, 'next/sw.js')); await w3.ev('install'); await w3.ev('activate'); overrides.set('tex/fx_atlas.webp', Buffer.from('broken'));
await w3.ev('message', { data: { t: 'fill' } }); let l3 = w3.msgs[w3.msgs.length - 1]; A(l3.done === l3.total - 1, 'a wrong file is not stored (' + l3.done + ' of ' + l3.total + ')');
r = await w3.get(B + 'tex/fx_atlas.webp'); A(r.status === 200 && (await r.text()) === 'broken' && stores.get('void-ace-next').m.size === l3.total - 1, 'the wrong file is passed through but never kept');
overrides.delete('tex/fx_atlas.webp'); await w3.ev('message', { data: { t: 'fill' } }); l3 = w3.msgs[w3.msgs.length - 1]; A(l3.done === l3.total, 'the next fill completes it');
