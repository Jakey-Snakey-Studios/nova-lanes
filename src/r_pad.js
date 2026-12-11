// ================= controller menus: drive every screen with a game controller =================
// D-pad or left stick moves a glowing focus between the buttons on screen, A selects, B goes back,
// LB/RB switch tabs, left/right nudges sliders, right stick scrolls long lists. Works on Xbox, PlayStation and MFi pads.
const PADUI = { el: null, prev: [], rep: 0, dirHeld: '', layer: null, ps: false, hint: null, scrollY: 0 };
function padLayer() {
  const vis = id => { const e = $(id); return e && !e.classList.contains('hide') && e.offsetParent !== null ? e : null };
  const np = $('newPanel'); if (np && np.offsetParent !== null && getComputedStyle(np).display !== 'none') return { el: np, back: () => { const h = $('npHide'); h && h.click() } };
  let e;
  if (e = vis('dlg')) return { el: e, back: () => { const b = [...$('dlgF').querySelectorAll('button')]; const c = b.find(x => /close|cancel|back|no|later|stay/i.test(x.textContent)) || (b.length === 1 ? b[0] : null); c && c.click() } };
  if (e = vis('pause')) return { el: e, back: () => closePause(), start: () => closePause() };
  if (e = vis('map')) return { el: e, back: () => show('map', false), start: () => show('map', false) };
  if (e = vis('station')) return { el: e, back: () => { const b = $('stSave'); b && b.offsetParent && b.click() }, tabs: () => [...$('stTabs').querySelectorAll('button')].filter(padShown) };
  for (const p of document.querySelectorAll('.pnl')) if (!p.classList.contains('hide') && p.offsetParent !== null) return { el: p, back: () => { const x = [...p.querySelectorAll('button')].find(b => /close|back|done|‹/i.test(b.textContent)); x && x.click() } };
  if (e = vis('hgUI')) return { el: e, back: () => { } };
  if (e = vis('title')) return { el: e, back: () => { } };
  return null;
}
function padShown(b) { if (b.disabled || b.offsetParent === null) return false; const r = b.getBoundingClientRect(); return r.width > 4 && r.height > 4 && getComputedStyle(b).visibility !== 'hidden' }
function padItems(root) { return [...root.querySelectorAll('button, .btn, input[type=range], select, [data-t], .hs, .cbtn')].filter(b => !b.closest('.hide') && padShown(b) && (b.tagName !== 'DIV' || b.onclick || b.dataset.t)) }
function padFocus(el) {
  if (PADUI.el) PADUI.el.classList.remove('padf');
  PADUI.el = el; padRing(); if (!el) return;
  el.classList.add('padf'); el.scrollIntoView({ block: 'nearest', inline: 'nearest' });
}
// angled buttons clip their own outline, so the focus is a separate glowing frame that follows the focused button
function padRing() {
  let r = $('padRing'); if (!r) { r = document.createElement('div'); r.id = 'padRing'; document.body.appendChild(r) }
  const e = PADUI.el; if (!e || DEV !== 'pad' || e.offsetParent === null) { r.style.display = 'none'; return }
  const b = e.getBoundingClientRect(); r.style.display = 'block'; r.style.left = (b.left - 5) + 'px'; r.style.top = (b.top - 5) + 'px'; r.style.width = (b.width + 10) + 'px'; r.style.height = (b.height + 10) + 'px';
}
function padMove(items, dir) {
  const cur = PADUI.el; if (!cur || !items.includes(cur)) { padFocus(items[0]); return }
  const a = cur.getBoundingClientRect(), ax = a.left + a.width / 2, ay = a.top + a.height / 2;
  const dx = dir === 'l' ? -1 : dir === 'r' ? 1 : 0, dy = dir === 'u' ? -1 : dir === 'd' ? 1 : 0;
  let best = null, bs = 1e9;
  for (const b of items) {
    if (b === cur) continue; const r = b.getBoundingClientRect(), bx = r.left + r.width / 2, by = r.top + r.height / 2;
    const px = bx - ax, py = by - ay, along = px * dx + py * dy; if (along <= 4) continue;
    const off = M.abs(px * dy) + M.abs(py * dx); if (off > along * 1.8) continue; const s = along * 2 + off * 1.5; if (s < bs) { bs = s; best = b }
  }
  if (best) { padFocus(best); sfx('click', .25, 1.4) }
}
function padHint(on, layer) {
  if (!PADUI.hint) { const d = document.createElement('div'); d.id = 'padHint'; document.body.appendChild(d); PADUI.hint = d }
  const h = PADUI.hint; h.style.display = on ? 'flex' : 'none'; if (!on) return;
  const g = PADUI.ps ? ['✕', '○', 'L1', 'R1'] : ['A', 'B', 'LB', 'RB'];
  const html = `<span><i>${g[0]}</i>Select</span><span><i>${g[1]}</i>Back</span>` + (layer && layer.tabs ? `<span><i>${g[2]}</i><i>${g[3]}</i>Tabs</span>` : '');
  if (h.innerHTML !== html) h.innerHTML = html;
}
function padUI(dt) {
  const pads = navigator.getGamepads ? navigator.getGamepads() : []; let gp = null;
  for (const p of pads) if (p && p.connected) { gp = p; break }
  const layer = gp ? padLayer() : null;
  if (!gp || !layer) { padHint(false); const rg = $('padRing'); if (rg) rg.style.display = 'none'; if (PADUI.el && !gp) padFocus(null); if (gp) PADUI.prev = gp.buttons.map(b => b.pressed); return }
  PADUI.ps = /054c|dualsense|dualshock|playstation/i.test(gp.id) || (/wireless controller/i.test(gp.id) && !/xbox|xinput|045e/i.test(gp.id));
  const b = i => !!(gp.buttons[i] && gp.buttons[i].pressed), was = i => !!PADUI.prev[i], edge = i => b(i) && !was(i);
  const any = gp.buttons.some(x => x.pressed) || gp.axes.some(v => M.abs(v) > .5);
  if (any) DEV = 'pad';
  const active = DEV === 'pad';
  padHint(active, layer);
  if (!active) { padRing(); PADUI.prev = gp.buttons.map(x => x.pressed); return }
  if (PADUI.layer !== layer.el) { PADUI.layer = layer.el; padFocus(null) }
  const items = padItems(layer.el);
  if (!PADUI.el || !items.includes(PADUI.el)) padFocus(items.find(x => x.classList.contains('am') || x.classList.contains('on')) || items[0]);
  // direction with key-repeat: first step at once, then every 0.13 s after a 0.35 s hold
  const ax = gp.axes[0] || 0, ay = gp.axes[1] || 0;
  const dir = b(12) || ay < -.6 ? 'u' : b(13) || ay > .6 ? 'd' : b(14) || ax < -.6 ? 'l' : b(15) || ax > .6 ? 'r' : '';
  if (dir) {
    if (dir !== PADUI.dirHeld) { PADUI.dirHeld = dir; PADUI.rep = .35; padDir(items, dir) }
    else if ((PADUI.rep -= dt) <= 0) { PADUI.rep = .13; padDir(items, dir) }
  } else PADUI.dirHeld = '';
  // right stick scrolls the panel body
  const ry = gp.axes[3] || 0; if (M.abs(ry) > .2) { const sc = layer.el.querySelector('.cbody,#mapSide,#hgPane') || layer.el; sc.scrollTop += ry * dt * 900 }
  if (edge(0) && PADUI.el) { const e = PADUI.el; if (e.tagName === 'INPUT') { } else { e.click(); sfx('click', .4) } }
  if (edge(1)) { layer.back(); sfx('click', .3, .8) }
  if (edge(9) && layer.start) layer.start();
  if (edge(8) && layer.el.id === 'map') show('map', false);
  if ((edge(4) || edge(5)) && layer.tabs) { const t = layer.tabs(); if (t.length) { let i = t.findIndex(x => x.classList.contains('on')); i = (i + (edge(5) ? 1 : -1) + t.length) % t.length; t[i].click(); padFocus(null); sfx('click', .35, 1.2) } }
  padRing(); PADUI.prev = gp.buttons.map(x => x.pressed);
  // the flight code keeps its own button memory: line it up so a menu press never fires again on return to flight
  if (typeof gpPrev !== 'undefined') gp.buttons.forEach((x, i) => gpPrev[i] = x.pressed);
}
function padDir(items, dir) {
  const e = PADUI.el;
  if (e && e.tagName === 'INPUT' && e.type === 'range' && (dir === 'l' || dir === 'r')) { // sliders: left and right change the value
    const st = parseFloat(e.step) || .05; e.value = clamp(parseFloat(e.value) + (dir === 'r' ? st : -st), parseFloat(e.min), parseFloat(e.max));
    e.dispatchEvent(new Event('input', { bubbles: true })); e.dispatchEvent(new Event('change', { bubbles: true })); return;
  }
  padMove(items, dir);
}
