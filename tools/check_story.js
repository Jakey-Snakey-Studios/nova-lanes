// Story check: every chapter can be reached and played, and every line of every scene has its words, its speaker and its sound.
// Usage: node tools/check_story.js .     (needs ffprobe)
const fs = require('fs'), cp = require('child_process'), path = require('path');
const root = path.resolve(process.argv[2] || '.'), rd = f => fs.readFileSync(root + '/' + f, 'utf8');
const V3 = (x = 0, y = 0, z = 0) => ({ x, y, z });
const w = rd('src/b_world.js'), SYS = new Function('V3', w.slice(w.indexOf('const SYS = {'), w.indexOf('for (const k in SYS)')) + '; return SYS;')(V3);
const k = rd('src/k_story.js'), a = k.indexOf('const STORY = ['), b = k.indexOf('const actOf');
const { STORY, ACTS } = new Function('CR', k.slice(a, b) + '; return { STORY, ACTS };')(10);
const SV = JSON.parse(rd('src/story_vox.json')), comms = rd('src/p_comms.js'), log = rd('src/p_log.js');
const col = comms.slice(comms.indexOf('CAST_COL'), comms.indexOf('}', comms.indexOf('CAST_COL'))), codex = log.slice(log.indexOf('CODEX_CAST'), log.indexOf('};', log.indexOf('CODEX_CAST')));
const bad = [], P = s => bad.push(s);
const stationSys = id => Object.keys(SYS).find(s => SYS[s].stations.some(t => t.id === id));
const xpFor = r => Math.round(500 * Math.pow(r - 1, 1.85));

// 1) the acts cover the table, in order
ACTS.forEach((A, i) => { if (i && A[2] <= ACTS[i - 1][2]) P(`act ${i + 1} ends before act ${i}`) });
if (ACTS[ACTS.length - 1][2] !== STORY.length - 1) P(`the last act ends at chapter ${ACTS[ACTS.length - 1][2]} but the story has ${STORY.length - 1}`);

// 2) each chapter: its place exists and can be flown to with the jump holes the story has handed over by then
const found = {}; let xp = 0, lastRank = 0;
const reach = (from) => { const seen = new Set([from]), q = [from]; while (q.length) { const s = q.shift(); for (const g of SYS[s].gates) { if (seen.has(g.to)) continue; if (g.hole && !found[s + '>' + g.to]) continue; if (SYS[g.to].hidden && !found[g.to]) continue; seen.add(g.to); q.push(g.to) } } return seen };
STORY.forEach((c, i) => {
  const m = c.m, tag = `chapter ${i} "${c.t}"`;
  if (c.rank < lastRank) P(`${tag}: rank ${c.rank} is lower than the chapter before`); lastRank = c.rank;
  if (!c.brief || c.brief.length < 40) P(`${tag}: no briefing`);
  for (const f of c.find || []) {
    if (f.includes('>')) { const [x, y] = f.split('>'); const g = SYS[x] && SYS[x].gates.find(g => g.to === y); if (!g) P(`${tag}: no gate ${f}`); else if (!g.hole) P(`${tag}: ${f} is not a jump hole`); found[f] = found[y + '>' + x] = 1 }
    else { if (!SYS[f]) P(`${tag}: unknown system ${f}`); else if (!SYS[f].hidden) P(`${tag}: ${f} is not hidden`); found[f] = 1 }
  }
  const sys = m.kind === 'deliver' ? stationSys(m.to) : m.sys;
  if (!sys || !SYS[sys]) { P(`${tag}: place not found (${m.to || m.sys})`); return }
  if (!reach('haven').has(sys)) P(`${tag}: ${sys} cannot be reached from Haven with the jump holes charted so far`);
  if (m.kind === 'raid' && !(SYS[sys].bases || []).some(x => x.id === m.base)) P(`${tag}: no base ${m.base} in ${sys}`);
  if (m.kind === 'patrol' && !(m.pts && m.pts.length >= 2 && m.n)) P(`${tag}: patrol needs points and a count`);
  if (m.kind === 'escort' && !(m.from && m.to)) P(`${tag}: escort needs both ends`);
  if (['ace', 'defend', 'bounty', 'raid'].includes(m.kind) && !m.pos) P(`${tag}: no position`);
  if (!(m.reward > 0)) P(`${tag}: no reward`);
  c._xp = xp; xp += m.reward / 5 / 10;
});

// 3) every scene line: speaker known everywhere, words present, sound inside its file
const durs = {}; const dur = who => durs[who] ??= (() => { const f = `${root}/sfx/story_${who}.mp3`; if (!fs.existsSync(f)) return 0; return +cp.execSync(`ffprobe -v error -show_entries format=duration -of csv=p=0 "${f}"`).toString() })();
let lines = 0, longest = ['', ''];
STORY.forEach((c, i) => {
  const sc = SV.scenes[i]; if (!sc) { P(`chapter ${i}: no scenes`); return }
  for (const part of ['start', 'mid', 'end']) {
    if (!sc[part] || !sc[part].length) { P(`chapter ${i}: no ${part} scene`); continue }
    for (const [who, key] of sc[part]) {
      lines++; const s = SV.spk[who];
      if (!SV.cast[who]) P(`chapter ${i} ${part}: ${who} is not in the cast`);
      if (!new RegExp(`\\b${who}:`).test(col)) P(`chapter ${i} ${part}: ${who} has no comms colour`);
      if (who !== 'denise' && !new RegExp(`\\b${who}:`).test(codex)) P(`chapter ${i} ${part}: ${who} has no Log entry`);
      if (!s || !s.t[key] || !s.t[key][0]) { P(`chapter ${i} ${part}: ${who} ${key} has no words`); continue }
      if (s.t[key][0].length > longest[0].length) longest = [s.t[key][0], `${who} ${key}`];
      const o = s.i[key] && s.i[key][0];
      if (!o) { P(`chapter ${i} ${part}: ${who} ${key} has no sound`); continue }
      if (!(o[0] >= 0 && o[1] > .4 && o[0] + o[1] <= dur(who) + .01)) P(`chapter ${i} ${part}: ${who} ${key} sound [${o}] is outside its file (${dur(who).toFixed(2)} s)`);
    }
  }
});
// no two lines of one speaker overlap
for (const who in SV.spk) { const L = Object.entries(SV.spk[who].i).map(([key, v]) => [v[0][0], v[0][0] + v[0][1], key]).sort((x, y) => x[0] - y[0]); for (let j = 1; j < L.length; j++) if (L[j][0] < L[j - 1][1] - .001) P(`${who}: ${L[j - 1][2]} and ${L[j][2]} overlap in the sound file`) }
for (const n in SV.scenes) if (!STORY[n]) P(`scenes for chapter ${n}, which does not exist`);

console.log(`${STORY.length} chapters in ${ACTS.length} acts, ${lines} spoken lines. Longest line: ${longest[0].length} characters (${longest[1]}).`);
console.log('Rank needed and story XP in hand at each chapter (kills and side contracts make up the gap):');
console.log(STORY.map((c, i) => `  ${String(i).padStart(2)} ${c.t.padEnd(20)} rank ${String(c.rank).padStart(2)} needs ${String(xpFor(c.rank)).padStart(6)}  story so far ${String(Math.round(c._xp)).padStart(6)}`).join('\n'));
console.log(bad.length ? bad.map(x => 'PROBLEM ' + x).join('\n') + `\n${bad.length} PROBLEMS` : 'No problems found');
process.exit(bad.length ? 1 : 0);
