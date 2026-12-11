// Runs the game's own sector map drawing code (from src/h_ui.js) against a stand-in canvas at phone and tablet sizes,
// with every hidden system found, and reports any label that covers another label, a system dot, or the panel edge.
// Text widths are estimated (no fonts here), so treat a pass as "the layout works", not as a pixel check.
// usage: node tools/check_map.js <repo folder>
const fs = require('fs'), root = process.argv[2] || '.', M = Math, TAU = M.PI * 2;
const world = fs.readFileSync(root + '/src/b_world.js', 'utf8'), V3 = (x = 0, y = 0, z = 0) => ({ x, y, z });
const SYS = new Function('V3', world.slice(world.indexOf('const SYS = {'), world.indexOf('for (const k in SYS)')) + '; return SYS;')(V3);
const ui = fs.readFileSync(root + '/src/h_ui.js', 'utf8');
const a = ui.indexOf("    const known = k => !SYS[k].hidden"), b = ui.indexOf("    const sel = mapSel && mapSel.sys;");
if (a < 0 || b < 0) { console.log('Could not find the sector map code in src/h_ui.js'); process.exit(1) }
const draw = new Function('SYS', 'SAVE', 'CUR', 'mapSel', 'mapItems', 'holeFound', 'THREE', 'M', 'TAU', 'x', 'w', 'h', ui.slice(a, b) + '; return N;');
const THREE = { Color: function (c) { this.getHexString = () => ('000000' + c.toString(16)).slice(-6) } };
let problems = 0;
for (const [name, w, h] of [['Phone Landscape (844x390)', 630, 318], ['Stress Test, Smaller Than Any Studio Device (667x375)', 455, 300], ['iPad Mini Landscape (1133x744)', 870, 660], ['iPad (1180x820)', 870, 736], ['Desktop', 870, 900]]) {
  for (const all of [false, true]) {
    const texts = []; let font = '';
    const x = new Proxy({}, { get: (t, k) => k === 'measureText' ? s => ({ width: s.length * parseFloat(font.match(/([\d.]+)px/)[1]) * (/Orbitron/.test(font) ? .8 : .55) }) : k === 'createRadialGradient' ? () => ({ addColorStop() { } }) : k === 'fillText' ? (s, tx, ty) => texts.push([s, tx, ty]) : k in t ? t[k] : () => { }, set: (t, k, v) => { if (k === 'font') font = v; t[k] = v; return true } });
    const found = {}; if (all) for (const k in SYS) if (SYS[k].hidden) found[k] = 1;
    let N; try { N = draw(SYS, { found }, { id: 'haven' }, { sys: 'cinder' }, [], () => all, THREE, M, TAU, x, w, h) } catch (e) { console.log(name, 'the map code threw:', e.message); problems++; continue }
    const hit = (p, q) => p[0] < q[2] && q[0] < p[2] && p[1] < q[3] && q[1] < p[3], bad = [];
    for (let i = 0; i < N.length; i++) { const p = N[i]; if (p.lab[0] < 0 || p.lab[2] > w || p.lab[1] < 0 || p.lab[3] > h) bad.push(p.S.name + ' label runs off the panel'); for (let j = 0; j < N.length; j++) { if (i === j) continue; if (j > i && hit(p.lab, N[j].lab)) bad.push(p.S.name + ' label covers ' + N[j].S.name + ' label'); if (hit(p.lab, N[j].dot)) bad.push(p.S.name + ' label covers ' + N[j].S.name) } }
    if (texts.length !== N.length * 2 && texts.length !== N.length) bad.push('expected ' + N.length + ' or ' + N.length * 2 + ' labels drawn, got ' + texts.length);
    let near = 1e9; for (let i = 0; i < N.length; i++) for (let j = i + 1; j < N.length; j++) near = M.min(near, M.hypot(N[i].px - N[j].px, N[i].py - N[j].py));
    console.log(`${name}${all ? ', every hidden system found' : ''}: ${N.length} systems, closest pair ${near | 0} px apart, ${bad.length ? bad.join('; ') : 'no overlaps'}`); if (!/^Stress/.test(name)) problems += bad.length; // the stress size is reported but does not fail the check
  }
}
console.log(problems ? problems + ' problems' : 'No problems found'); process.exit(problems ? 1 : 0);
