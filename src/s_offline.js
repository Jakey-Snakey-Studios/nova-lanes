// ================= offline play: a service worker (sw.js, made by tools/mksw.py) keeps the page and every game file on the device =================
// Only on the live site, or with ?sw=1 for a local test: a local test server hands out a different build from the same address each time.
// The title screen says how far along the copy is. A newer build takes over only while you are on the title screen, never in flight.
(function () {
  if (!('serviceWorker' in navigator) || !(/github\.io$/.test(location.hostname) || /[?&]sw=1/.test(location.search)) || /showcase/.test(location.hash)) return; // not inside the Showcase's demo frame
  const sw = navigator.serviceWorker, had = !!sw.controller, el = $('tOff'); let reg = null, asked = false;
  const note = (d, n) => { if (el && !$('title').classList.contains('upd')) el.textContent = n && d >= n ? 'Offline Play: Ready' : n ? 'Saving For Offline Play: ' + M.floor(d / n * 100) + '%' : '' };
  sw.addEventListener('message', e => { const m = e.data || {}; if (m.t === 'offline') note(m.done, m.total) });
  sw.addEventListener('controllerchange', () => { if (had && !window.__swReload) { window.__swReload = 1; location.reload() } }); // a newer build took over: load it
  const takeover = () => { if (reg && reg.waiting && sw.controller && GAME.mode === 'title' && !asked) { asked = true; if (el) el.textContent = 'Updating…'; reg.waiting.postMessage({ t: 'takeover' }) } };
  // while a newer build is coming down, the title's buttons wait (a few seconds on Wi-Fi), so nobody starts a session on the build that is about to be replaced.
  // If it takes longer than 25 seconds, or fails, the buttons come back and the newer build takes over the next time the title screen is up.
  const hold = on => { const t = $('title'); if (t) t.classList.toggle('upd', on); if (on && el) el.textContent = 'Updating…' };
  const watch = w => {
    if (!w) return; if (had) { hold(true); setTimeout(() => hold(false), 25000) }
    w.addEventListener('statechange', () => { if (w.state === 'installed') takeover(); if (w.state === 'redundant') { asked = false; hold(false) } });
  };
  sw.register(window.JSS_SW || 'sw.js').then(r => {
    reg = r; watch(r.installing); r.addEventListener('updatefound', () => watch(r.installing)); takeover();
    setInterval(takeover, 3000); // a build that finished downloading in flight waits here until you are back on the title screen
    // once the title screen is up and the game's own loading is done, copy the rest of the files in the background
    const fill = () => { const a = r.active || sw.controller; if (a && $('load').classList.contains('off')) a.postMessage({ t: 'fill' }); else setTimeout(fill, 2000) };
    setTimeout(fill, 3000);
  }).catch(() => { });
})();
