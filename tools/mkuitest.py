#!/usr/bin/env python3
"""Makes next/ui.html: the game's own styles and screen markup with no 3D, so the menus and the HUD can be looked at in a browser that has no graphics card.
Usage: mkuitest.py <repo dir>      (build first with src/build.sh)
Open it as  ui.html?w=1133&h=744&tab=1&touch=1&scr=hud   (w, h: screen size; tab=1: treat as a tablet; scr: title, hud, hangar, pause, station; station takes t=upg, yard or trade)
The tablet scale, the screen-box helpers and the label code are cut from the real source files, not copied by hand, so this page tests the code the game runs."""
import sys, os, re
repo = sys.argv[1]
rd = lambda p: open(os.path.join(repo, p), encoding='utf-8').read()
page = rd('index.html')
style = page[page.index('<style'):page.index('</style>') + 8]
a = page.index('<div id="app">'); b = page.index('<script type="module">')
app = page[a:b]
app = re.sub(r'<script[\s\S]*?</script>', '', app)
core = rd('src/a_core.js')
i = core.index('// ---- tablet UI scale'); j = core.index('function resize() {')
zoom_code = core[i:j]
k = core.index("a.classList.toggle('touch', IS_TOUCH);", j) + len("a.classList.toggle('touch', IS_TOUCH);")
resize_head = core[j:k] + '\n}'
play = rd('src/g_play.js')
i = play.index('const HUDZ = []'); j = play.index('function arrowFree')
lab_code = 'const LABS = [];\n' + play[i:j]
m = re.search(r"function tagText[^\n]*\n", play); lab_code += m.group(0)
m = re.search(r"\{ const sb = appRect\(\$\('stat'\)\)[^\n]*?cb\.style\.top = top \}", play); cruise = m.group(0)
html = '''<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"><title>Void Ace Layout Test</title>
''' + style + '''
<style>html,body{margin:0;height:100%;background:#000;overflow:hidden}#cv{position:absolute;inset:0;width:100%;height:100%}#ov{position:absolute;inset:0;width:100%;height:100%;z-index:3;pointer-events:none}</style>
</head><body>
''' + app + '''
<script>
const Q = new URLSearchParams(location.search), M = Math, $ = id => document.getElementById(id), clamp = (v, a, b) => v < a ? a : v > b ? b : v;
if (Q.get('w')) { // host: one frame of the asked screen size
  const q = new URLSearchParams(Q); const w = +q.get('w'), h = +q.get('h'); q.delete('w'); q.delete('h');
  document.body.innerHTML = ''; document.body.style.cssText = 'background:#333;overflow:auto;height:auto';
  const f = document.createElement('iframe'); f.src = location.pathname + '?' + q; f.style.cssText = 'border:0;display:block;width:' + w + 'px;height:' + h + 'px'; document.body.appendChild(f);
} else {
  window.JSS_DEV = { tab: Q.get('tab') === '1' }; const IS_TOUCH = Q.get('touch') === '1'; let W, H, ROT = false;
  function vpSize() { return [innerWidth, innerHeight] }
''' + zoom_code + resize_head + '''
  for (const id of ['load', 'veil', 'hyperFx']) { const e = $(id); if (e) e.remove() }
  resize();
  const ov = $('ov'), oc = ov.getContext('2d'); ov.width = W; ov.height = H;
''' + lab_code + '''
  const scr = Q.get('scr') || 'hud', sky = Q.get('sky') || 'bright';
  // a stand-in sky: pale and bright on the left (the hard case for white labels), dark on the right
  { const c = $('cv'), g = c.getContext('2d'); c.width = W; c.height = H; const gr = g.createLinearGradient(0, 0, W, H); if (sky === 'bright') { gr.addColorStop(0, '#e9dcc0'); gr.addColorStop(.5, '#b9c7d6'); gr.addColorStop(1, '#0a1020') } else { gr.addColorStop(0, '#0a1020'); gr.addColorStop(1, '#1b2a4a') } g.fillStyle = gr; g.fillRect(0, 0, W, H);
    g.fillStyle = '#39445a'; g.beginPath(); g.ellipse(W / 2, H * .64, W * .085, H * .1, 0, 0, 7); g.fill(); g.fillStyle = '#fff8'; g.font = '12px sans-serif'; g.textAlign = 'center'; g.fillText('ship', W / 2, H * .64) }
  const show = id => $(id).classList.remove('hide', 'off');
  if (scr === 'title') { show('title'); show('credits') }
  if (Q.get('sw') === '1' && navigator.serviceWorker) { // sw=1: install the test page's offline cache from here and show its progress on the title screen (this page has no 3D, so it runs where the game cannot)
    const el = $('tOff'), sw = navigator.serviceWorker;
    sw.addEventListener('message', e => { const m = e.data || {}; if (m.t === 'offline' && el) el.textContent = m.total && m.done >= m.total ? 'Offline Play: Ready' : 'Saving For Offline Play: ' + M.floor(m.done / m.total * 100) + '%' });
    sw.register('sw.js').then(r => { if (el) el.textContent = 'Offline Cache: Registered'; const go = () => { const a = r.active; if (a) a.postMessage({ t: 'fill' }); else setTimeout(go, 1000) }; go() }).catch(e => { if (el) el.textContent = 'Offline Cache Failed: ' + e.message });
  }
  if (scr === 'pause') { show('hud'); show('pause'); $('pzBody').innerHTML = '<button class="btn">Resume</button><button class="btn alt">Sector Map</button><button class="btn alt">Settings</button><button class="btn alt">Controls</button><button class="btn alt">Quit To Title</button>' }
  if (scr === 'hangar') { show('hgUI'); let n = 0; for (const b of document.querySelectorAll('#hgHot .hs')) { b.style.transform = 'translate(' + (W * (.3 + .18 * (n % 4))) + 'px,' + (H * (.4 + .2 * M.floor(n / 4))) + 'px) translate(-50%,-100%)'; n++ } }
  if (scr === 'station') { // the docked side panel with the Upgrades tab open: tabs, cards, the "can't afford yet" tag, the "fully upgraded" tag
    show('station'); $('station').classList.add('side'); for (const b of $('stTabs').children) b.classList.toggle('on', b.dataset.t === (Q.get('t') || 'upg'));
    const up = (n, l, tag) => '<div class="up"><h3>' + n + '<span class="mut">Lv ' + l + '/5</span></h3><div class="pips">' + [0, 1, 2, 3, 4].map(i => '<i class="' + (i < l ? 'on' : '') + '"></i>').join('') + '</div><p>Stronger with every level, and it carries over to every ship you fly.</p>' + tag + '</div>';
    $('stBody').innerHTML = '<div class="upg">' + up('Hull Plating', 2, '<span class="mkTag cash">Lv 3 · 48,000 cr <em>(Need 109,500 More)</em></span>') + up('Shield Capacitor', 5, '<span class="mkTag max">Fully Upgraded</span>') + up('Engine Tuning', 1, '<button class="btn sm am"><span class="ul">Upgrade · </span><span class="us">▲ </span>12,000 cr</button>') + up('Weapon Cooling', 0, '<span class="mkTag cash">Lv 1 · 6,000 cr <em>(Need 500 More)</em></span>') + '</div>';
    $('stCash').textContent = '1,400 cr';
    if (Q.get('t') === 'trade') { // the Trade tab: hold header, filter chips, items with Sell buttons, and the Buy Goods list
      const it = (n, q, cat, d, pr, col) => '<div class="it"><div class="itN"><b style="color:' + col + '">' + n + '</b> <span class="mut">×' + q + '</span><small>' + cat + ' · ' + (q * 0.4).toFixed(1) + ' t · ' + d + '</small></div><div class="itB"><b class="am">' + pr + ' cr</b><button class="btn sm alt">Sell 1</button>' + (q > 1 ? '<button class="btn sm alt">All</button>' : '') + '</div></div>';
      const kv = (n, w, pr, off) => '<div class="kv"><span>' + n + ' <small class="mut">' + w + ' t</small></span><span><b class="am">' + pr + ' cr</b> <button class="btn sm alt">Buy 1</button> <button class="btn sm alt"' + (off ? ' disabled' : '') + '>Buy 5</button></span></div>';
      $('stBody').innerHTML = '<div class="hold"><div class="holdHead"><h3>Cargo Hold</h3><span class="mut">14.2 t of 20 t</span><span class="purse">Station credits <b class="am">3,200 cr</b> · refills 40 cr a minute · pays 25% of value</span><div class="wbar"><i style="width:71%"></i></div></div><div class="chips">' + ['All', 'Ore', 'Salvage', 'Tech', 'Junk', 'Contraband'].map((c, i) => '<button class="chip' + (i ? '' : ' on') + '">' + c + '</button>').join('') + '</div><div class="inv">' + it('Reactor Coil', 3, 'Tech', 'Still warm. Shipyards pay well for these.', 410, '#c98bff') + it('Scrap Metal', 12, 'Salvage', 'Hull plating and twisted frames.', 18, '#cfd8e3') + it('Iridium Ore', 5, 'Ore', 'Dense, grey and worth the weight.', 96, '#7fd0ff') + it('Burnt Wiring', 1, 'Junk', 'Worth a little to someone.', 4, '#9aa7b6') + '</div><div class="row holdFoot"><button class="btn sm alt" id="sellJunk">Sell Junk · 4 cr</button><button class="btn sm am" id="sellAll">Sell Everything · 1,930 cr</button></div></div><div class="mis buy"><h3>Buy Goods</h3><p>Cheap here. Sell them in another system for a profit.</p>' + kv('Medical Supplies', 0.5, 140) + kv('Machine Parts', 1, 220) + kv('Luxury Goods', 0.3, 560, 1) + '</div>';
    }
    if (Q.get('t') === 'yard') { // the Shipyard tab as it shows docked in the hangar: ship tree on top, description, price, and the stat bars
      const bar = (n, v, m, mine) => '<div class="st"><span>' + n + '</span><div class="tr"><i style="width:' + (v / m * 100) + '%"></i><s style="left:' + (M.min(v, mine) / m * 100) + '%;width:' + (M.abs(v - mine) / m * 100) + '%;background:' + (v > mine ? 'var(--grn)' : 'var(--red)') + '"></s></div><b>' + v + '</b></div>';
      const names = ['Spitfire', 'Striker', 'Challenger', 'Dispatcher', 'Executioner', 'Imperial', 'Insurgent', 'Omen', 'Pancake', 'Zenith'];
      $('stBody').innerHTML = '<div class="yard"><div class="ytree"><div class="yhd"><b>Executioner</b><span>Heavy Gunship · Owned</span><button class="btn alt sm">‹</button><button class="btn alt sm">›</button></div><div class="tree">' + names.map((n, i) => '<button class="tn ' + (i === 0 ? 'fly' : i < 5 ? 'own' : i < 7 ? 'buy' : 'lock') + (i === 4 ? ' sel' : '') + '"><i>' + (i === 0 ? '▶' : i < 5 ? '✓' : 'R' + i) + '</i><small>' + n + '</small></button>').join('') + '</div></div><div class="stats"><div class="yact"><p class="mut">A slab of armour wrapped around four cannons. Slow to turn, slower to die, and it carries enough missiles to end most arguments early.</p><div class="ybuy"><span class="am rz yp">185,000 cr</span><button class="btn am sm">Buy Executioner</button></div></div><div class="sg">' + bar('Speed', 118, 155, 150) + bar('Agility', 14, 23, 21) + bar('Shields', 330, 330, 120) + bar('Hull', 370, 370, 140) + bar('Guns', 21, 21, 9) + bar('Missiles', 5, 5, 2) + bar('Cargo', 28, 60, 12) + '</div></div></div>';
    }
  }
  if (scr === 'hud') {
    show('hud'); if (IS_TOUCH) show('ctl');
    $('objT').textContent = 'Escort The Convoy'; $('objS').textContent = 'Stay within 2 km of the freighter Marigold until it reaches the Haven gate'; $('cash').textContent = '1,400 cr';
    $('msg').textContent = 'Entering Haven'; $('msg').classList.add('on'); $('sub').textContent = 'D.E.N.I.S.E.: Haven control has us on approach. Mind the freighters.'; $('sub').classList.add('on');
    if (Q.get('dock') !== '0') { show('ctxB'); $('ctxB').classList.toggle('low', Q.get('hint') !== '1') }
    if (Q.get('hint') === '1') { show('hint'); $('hint').innerHTML = '<span class="hk am"><b>F</b>Dock</span>' }
    if (Q.get('hero') === '1') show('heroBtn');
    if (Q.get('feed') === '1') $('feed').innerHTML = '<div>+2 <b>Scrap Metal</b></div><div>+1 <b>Reactor Coil</b></div><div>Bounty <b>+1,250 cr</b></div>'; // loot lines under the speed readout
    if (Q.get('comms') === '1') { const el = $('comms'); el.style.setProperty('--cc', '#b9a4ff'); el.innerHTML = '<div class="cmP"><canvas width="112" height="112"></canvas><span>CK</span></div><div class="cmT"><b>Adm. Corvin Kade</b><i>Dominion</i><p>I built a throne, pilot, and she sat in it. Give me your computer and I can take it back.</p></div>'; el.classList.add('on') }
    $('hud').style.setProperty('--ob', ($('obj').offsetTop + $('obj').offsetHeight) + 'px');
    if (Q.get('sub') === '0') $('sub').classList.remove('on'); if (Q.get('msg') === '0') $('msg').classList.remove('on');
    $('stick').style.left = (W * .14 + 20) + 'px'; $('stick').style.top = (H * .68) + 'px';
    const rc = $('radar'), s = rc.clientWidth; rc.width = rc.height = s; const rx = rc.getContext('2d'); rx.strokeStyle = '#7fd8ff'; rx.fillStyle = '#060b16c0'; rx.beginPath(); rx.arc(s / 2, s / 2, s / 2 - 2, 0, 7); rx.fill(); rx.stroke();
    requestAnimationFrame(() => setTimeout(() => {
      ''' + cruise + '''
      hudZones();
      if (Q.get('zones') === '1') { oc.fillStyle = 'rgba(255,0,60,.28)'; for (const [l, t, r, b] of HUDZ) oc.fillRect(l, t, r - l, b - t); oc.fillStyle = 'rgba(60,255,120,.22)'; for (const [l, t, r, b] of LABZ) oc.fillRect(l, t, r - l, b - t) }
      oc.save(); hudClip(); oc.font = ofn(13); oc.textAlign = 'center';
      for (let y = 24; y < H; y += 44 * UIZ) for (let x = 60; x < W; x += 150 * UIZ) { oc.strokeStyle = '#7fd8ff'; oc.lineWidth = 1.4; oc.strokeRect(x - 6, y - 6, 12, 12); tagText('Haven Station · 1.2 km', x, y - 12, ((x / 150 | 0) + (y / 44 | 0)) % 2 ? '#7fd8ff' : '#ffffff', .85) }
      oc.restore(); document.title = 'ready z=' + UIZ + ' zrect=' + ZRECT + ' zones=' + HUDZ.length + ' ' + W + 'x' + H;
    }, 300));
  } else document.title = 'ready z=' + UIZ + ' ' + W + 'x' + H;
}
</script></body></html>
'''
os.makedirs(os.path.join(repo, 'next'), exist_ok=True)
open(os.path.join(repo, 'next', 'ui.html'), 'w', encoding='utf-8').write(html)
print('wrote next/ui.html', len(html.encode()), 'bytes')
