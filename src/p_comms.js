// ================= story comms: voiced scenes with portraits (Act 1 "Salvage") =================
// Script source: /home/claude/vox/story_act1.py -> build_story.py -> one Kokoro sprite per speaker (sfx/story_<who>.mp3)
// and an index (src/story_vox.json, injected below by build.sh). A scene plays when a story chapter starts,
// when you first make contact, and when it ends. D.E.N.I.S.E.'s chatter waits while a scene plays.
const SV = /*STORYVOX*/{};
const CM = { q: [], cur: 0, buf: {}, src: null, log: [] };
const CAST_COL = { hale: '#7fd3e6', vex: '#ff6b5a', quill: '#ffc24a', kade: '#b9a4ff', denise: '#9ff0c8' };
let cmReq = 0;
function storyVoxLoad() {
  if (cmReq || !SV.cast) return; cmReq = 1;
  for (const k in SV.cast) fetch('sfx/story_' + k + '.mp3').then(r => r.arrayBuffer()).then(ab => new Promise(res => { const go = () => AC.decodeAudioData(ab).then(b => { CM.buf[k] = b; res() }).catch(res); if (AC) go(); else { const t = setInterval(() => { if (AC) { clearInterval(t); go() } }, 500) } })).catch(() => { });
}
function storyScene(ch, part) {
  const sc = SV.scenes && SV.scenes[ch] && SV.scenes[ch][part]; if (!sc) return;
  storyVoxLoad(); CM.q.push(...sc); if (!CM.cur) commsNext();
}
function commsNext() {
  clearTimeout(CM.cur); CM.cur = 0;
  const it = CM.q.shift(), el = $('comms');
  if (!it) { el.classList.remove('on'); return }
  const [who, key] = it, S = SV.spk && SV.spk[who], txt = S && S.t[key] ? S.t[key][0] : '', o = S && S.i[key] ? S.i[key][0] : null;
  const dur = o ? o[1] : 1.4 + txt.length * .055, c = SV.cast[who] || { name: who, role: '' };
  CM.log.push({ who, txt, ch: SAVE.story }); if (CM.log.length > 80) CM.log.shift();
  el.style.setProperty('--cc', CAST_COL[who] || '#cfd8e3');
  el.innerHTML = `<div class="cmP"><span>${c.ini || '?'}</span></div><div class="cmT"><b>${c.name}</b><i>${c.role}</i><p>${txt}</p></div>`;
  el.classList.add('on');
  if (AC && CM.buf[who] && AC.state === 'running' && o && SAVE.set.copilot !== false) {
    try { if (CM.src) CM.src.stop() } catch (e) { }
    const s = AC.createBufferSource(); s.buffer = CM.buf[who]; const g = AC.createGain(); g.gain.value = 1.15; s.connect(g); g.connect(SFXG); s.start(0, o[0], o[1]); CM.src = s;
    if (MUSG) { const t = AC.currentTime; MUSG.gain.cancelScheduledValues(t); MUSG.gain.setTargetAtTime(SAVE.set.music * .55 * .4, t, .08); MUSG.gain.setTargetAtTime(SAVE.set.music * .55, t + dur + .3, .5) }
  }
  // D.E.N.I.S.E.'s own chatter stays quiet until the scene is over
  denBusy = performance.now() / 1000 + dur + .5 + CM.q.length * 3; denCurPri = 9;
  CM.cur = setTimeout(commsNext, (dur + .45) * 1000);
}
function commsSkip() { CM.q.length = 0; try { if (CM.src) CM.src.stop() } catch (e) { } commsNext() }
// contact trigger: the first time a story mission's enemies appear, or you get close to its marker
function commsTick() {
  const m = SAVE.mission; if (!m || m.story === undefined || m.midDone || !PLAYER || !PLAYER.alive || GAME.mode !== 'camp') return;
  let near = false; try { if (m.sys === CUR.id) near = missionPos(m).distanceTo(PLAYER.pos) < 2600 } catch (e) { }
  if (m.spawned || (near && m.kind !== 'patrol')) { m.midDone = 1; storyScene(m.story, 'mid') }
}
