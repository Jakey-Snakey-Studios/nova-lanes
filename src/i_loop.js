
// ================= music follows the action =================
function updMood(dt) {
  if (!Music.ready) return;
  let want = 'calm';
  if (GAME.mode === 'title') want = 'calm';
  else if (GAME.docked) want = GAME.hangar ? 'hangar' : 'calm';
  else {
    const P = PLAYER;
    let fight = false;
    if (P && P.alive) {
      for (const s of SHIPS_LIVE) if (s.team === 1 && (s.pos.distanceTo(P.pos) < 2300 || s.tgt === P)) { fight = true; break }
      if (MISSILES.some(k => k.tgt === P)) fight = true;
      const B = GAME.battle; if (B && !B.won && !B.quiet && P.pos.length() < 5500) fight = true;
    } else if (GAME.deadT > 0) fight = true;
    if (fight) GAME.combatT = 7; else GAME.combatT -= dt;
    GAME.moodHold = M.max(0, (GAME.moodHold || 0) - dt);
    if (GAME.lane || GAME.jump) want = 'epic';
    else if (GAME.combatT > 0) want = 'combat';
    else if (GAME.moodHold > 0) want = 'epic';
  }
  if (want !== GAME.mood || Music.mood !== want) { GAME.mood = want; Music.set(want) }
}

// ================= random encounters and pirate nests =================
function updEncounters(dt) {
  if (GAME.mode !== 'camp' || !PLAYER || !PLAYER.alive || GAME.lane || GAME.jump || GAME.dock || GAME.tut) return;
  const S = SYS[CUR.id]; if (S.battle) return;
  const nearSt = CUR.stations.some(s => s.st.pos.distanceTo(PLAYER.pos) < 3200);
  GAME.encT -= dt;
  if (GAME.encT <= 0) {
    GAME.encT = rnd(55, 95);
    if (!nearSt && M.random() < S.hostile && SHIPS_LIVE.filter(s => s.team === 1).length < 3) {
      const fw = fwdOf(PLAYER, _v4); const c = PLAYER.pos.clone().addScaledVector(fw, 1700).add(V3(rnd(-500, 500), rnd(-150, 150), rnd(-500, 500)));
      spawnPack(c, 2 + (M.random() < S.hostile * .6 ? 1 : 0), S.ghosts ? 'dom' : 'pir', 'enc'); say('hostile'); banner('Pirates Inbound', 'They want your cargo');
    }
  }
  for (const F of CUR.fields) {
    const f = F.f; if (!f.pirates || GAME.fieldsDone.has(f.name)) continue;
    if (PLAYER.pos.distanceTo(f.pos) < f.r + 1200) { GAME.fieldsDone.add(f.name); const n = 2 + (M.random() < S.hostile ? 1 : 0); const pk = spawnPack(f.pos.clone().add(V3(rnd(-f.r, f.r) * .4, 0, rnd(-f.r, f.r) * .4)), n, 'pir', 'nest'); for (const s of pk) { s.state = 'patrol'; s.tgt = null; s.wp = f.pos.clone() } }
  }
  // tidy up far-away stragglers
  for (const s of [...SHIPS_LIVE]) if (s.team === 1 && s.tag !== 'mis' && s.pos.distanceTo(PLAYER.pos) > 9000) removeShip(s);
}
function updTurrets(dt) {
  if (!CUR) return;
  for (const st of CUR.stations) for (const t of st.tur) {
    t.cd -= dt; if (t.cd > 0) continue; t.obj.getWorldPosition(t.wpos);
    let best = null, bd = t.range * t.range;
    for (const s of SHIPS_LIVE) { if (s.team !== 1) continue; const d = s.pos.distanceToSquared(t.wpos); if (d < bd) { bd = d; best = s } }
    if (!best) { t.cd = .6; continue }
    t.cd = rnd(...(t.rof || [.45, .8])); const V = t.heavy ? 1300 : 1100, tof = M.sqrt(bd) / V;
    _v1.copy(best.pos).addScaledVector(best.vel, tof).add(_v2.set(rnd(-1, 1), rnd(-1, 1), rnd(-1, 1)).multiplyScalar(4)); // full lead, tight spread: station guns rarely miss
    _v2.copy(_v1).sub(t.wpos).normalize(); fireBolt(_v3.copy(t.wpos).addScaledVector(_v2, t.heavy ? 22 : 14), _v2, V, 0, t.dmg, null, t.heavy ? [1, .85, .3] : [.35, 1, .55], t.heavy ? 2.6 : 1.8); { const b = BOLTS[BOLTS.length - 1]; b.stn = 1; b.life = 2.4 }
    sfx('cannon', t.heavy ? .4 : .3, t.heavy ? .8 : 1.2, t.wpos, .12);
  }
}

// ================= step =================
let gateT = 0;
function step(dt) {
  gateT += dt; updPorts(gateT); if (CUR) for (const g of CUR.gates) g.disc.material.uniforms.t.value = gateT;
  if (GAME.mode !== 'title') updPlayer(dt);
  for (let i = SHIPS_LIVE.length - 1; i >= 0; i--) { const s = SHIPS_LIVE[i]; if (!s.player && s.ai) { aiThink(s, dt); if (GAME.battle) capCollide(s) } s.hitT && (s.hitT = M.max(0, s.hitT - dt)); if (!s.player && s.shT !== undefined) { s.shT -= dt; if (s.shT <= 0 && s.sh < s.shMax) s.sh = M.min(s.shMax, s.sh + s.shMax * .08 * dt) } }
  flameBegin(); for (const s of SHIPS_LIVE) { engineFx(s, dt); damageFx(s, dt) } flameEnd(dt); trailsDraw();
  updBattle(dt); updCaps(dt); updFS(dt); updTail(dt); updTurrets(dt);
  updBolts(dt); updMissiles(dt); updWeapons(dt); updBases(dt); updFx(dt); updPods(dt); updRocks(dt);
  if (GAME.mode === 'camp') { updMission(dt); updMission2(dt); updEncounters(dt); updEvents(dt); updRep(dt) }
  if (GAME.mode !== 'title') updWaypoint(dt); else beacon.visible = false;
  if (GAME.jump) updJump(dt);
  // tutorial raid
  if (GAME.tut === 1 && !SHIPS_LIVE.some(s => s.tag === 'tut')) { GAME.tut = 2; SAVE.cash += 1000 * CR; save(); banner('Raid Repelled', '+10,000 credits. Now dock at Haven Station'); say('raid_win', true); GAME.wp = { sys: CUR.id, pos: CUR.stations[0].dock.clone(), label: 'Haven Station', kind: 'st' }; setObj() }
  // death
  if (GAME.deadT > 0) { GAME.deadT -= dt; if (GAME.deadT <= 0) afterDeath() }
  if (GAME.mode === 'title') { updDemoCam(dt); if (COCK) COCK.visible = false } else if (GAME.dock && PLAYER && PLAYER.alive) { updDockCam(dt); if (COCK) COCK.visible = false } else if (GAME.launchCam && PLAYER && PLAYER.alive) { updLaunchCam(dt); if (COCK) COCK.visible = false } else if (PLAYER && PLAYER.alive) { if (cockpitOn()) updCockpit(dt); else { updCockpit(dt); updCam(dt) } }
  updDust(PLAYER && PLAYER.alive ? PLAYER.vel : (demoS ? demoS.vel : _v1.set(0, 0, 0)), dt);
  if (GAME.mode !== 'title' && PLAYER) { updHud(dt); drawRadar() }
  updMood(dt); denTick(dt);
  flybys();
  if (PLAYER && PLAYER.alive) engineHum(GAME.mode !== 'title' && !GAME.docked, PLAYER.spd / 200, PLAYER.boosting || !!GAME.lane); else engineHum(false, 0, false);
}

// ================= main loop =================
let last = performance.now(), slowT = 0, frameAvg = 16, frames = 0, frozenDrawn = false;
function frame(now) {
  requestAnimationFrame(frame);
  let dt = (now - last) / 1000; last = now; if (dt > .25) dt = 1 / 60; dt = M.min(dt, 1 / 24);
  frameAvg = frameAvg * .95 + dt * 1000 * .05;
  const station = !$('station').classList.contains('hide');
  const paused = GAME.paused || !$('map').classList.contains('hide') || !$('dlg').classList.contains('hide') && GAME.mode !== 'title';
  if (PRESS.has('pause') && GAME.mode !== 'title') { GAME.paused ? closePause() : (!anyPanel() && openPause()) }
  if (PRESS.has('map') && GAME.mode !== 'title' && !GAME.docked) { $('map').classList.contains('hide') ? (!anyPanel() && openMap()) : show('map', false) }
  if (station && !GAME.hangar) {
    if (!frozenDrawn) { draw(); frozenDrawn = true } // render once behind the station menu
    PRESS.clear(); return;
  }
  frozenDrawn = false;
  if (!paused) step(dt);
  if (GAME.hangar) hangarTick(dt); // the hangar keeps moving while its panels are open
  PRESS.clear();
  // keep it smooth: lower the resolution if frames run slow (before drawing, so a resize never shows a blank frame)
  if (frameAvg > 26) { slowT += dt; if (slowT > 2.5) { slowT = 0; if (SAVE.set.glow && !GAME.autoGlowOff) { GAME.autoGlowOff = true } else if (dprScale > .8) { dprScale = M.max(.8, dprScale * .9); resize() } } } else slowT = 0;
  if (!paused || !frames || GAME.hangar) draw();
  if (!paused) drawOverlay();
  frames++;
}
function draw() {
  if (GAME.hangar && HG) { hangarDraw(); return }
  if (SAVE.set.glow && !GAME.autoGlowOff) composer.render(); else renderer.render(scene, cam);
}

// ================= boot =================
async function boot() {
  const bar = $('ldBar').firstElementChild, T = $('ldT');
  let prog = 0; const setP = p => { prog = M.max(prog, p); bar.style.width = (prog * 100) + '%' };
  try {
    T.textContent = 'Loading hull textures…';
    const tex = ['striker_blue', 'bob_orange', 'dispatcher_purple', 'challenger_green', 'spitfire_red', 'executioner_blue', 'omen_orange', 'pancake_orange', 'zenith_red', 'insurgent_blue', 'insurgent_red', 'imperial_red', 'imperial_orange'];
    let n = 0; await Promise.all(tex.map(k => loadTex(k).then(t => { t.flipY = false; t.needsUpdate = true; setP(.05 + ++n / tex.length * .3) })));
    await Promise.all([loadTex('plates_c', true, true), loadTex('plates_n', false, true), loadTex('plates_r', false, true), loadTex('metal_c', true, true), loadTex('metal_n', false, true)]);
    for (const k of ['plates_c', 'plates_n', 'plates_r']) TEX[k].repeat.set(6, 3);
    T.textContent = 'Loading ships…';
    const mods = ['Striker', 'Bob', 'Dispatcher', 'Challenger', 'Spitfire', 'Executioner', 'Omen', 'Pancake', 'Zenith', 'Insurgent', 'Imperial', 'Reaper', 'Northstar', 'Delta', 'Lancer', 'Wraith', 'Corsair'].map(k => 'ship_' + k).concat(['turret_Laser_Quad', 'turret_Laser_Doble', 'hangar_kit', 'hangar_props']);
    n = 0; await Promise.all(mods.map(k => loadModel(k).then(g => { MODELS[k] = g.scene; setP(.35 + ++n / mods.length * .3) })));
    for (const k of ['turret_Laser_Quad', 'turret_Laser_Doble']) MODELS[k].traverse(o => { if (o.isMesh) { o.material = o.material.clone(); o.material.metalness = .7; o.material.roughness = .4; o.material.opacity = 1; o.material.transparent = false } });
    T.textContent = 'Loading sound…';
    RAW = await loadSfx(p => setP(.65 + p * .2)); denLoad();
    if (AC) for (const k in RAW) AC.decodeAudioData(RAW[k].slice(0)).then(b => BUF[k] = b).catch(() => { });
    makeMats();
    T.textContent = 'Detailing hulls…'; for (const k of tex) { shipMat(k); await new Promise(r => setTimeout(r, 0)) }
    T.textContent = 'Building the sector…';
    await new Promise(r => setTimeout(r, 30));
    enterSystem('front'); startBattle(true); GAME.battle.demo = true; GAME.mode = 'title';
    for (let i = 0; i < 30; i++) step(1 / 60);
    // warm up effect shaders so the first hit and kill don't hitch
    for (const e of SHB) { e.m.visible = true; e.m.position.copy(cam.position).add(V3(0, 0, -50)); e.m.scale.setScalar(.01) } shockwave(cam.position.clone().add(V3(0, 0, -60)), .01, [1, 1, 1]);
    renderer.compile(scene, cam); for (const e of SHB) e.m.visible = false;
    try { // hangar image-based lighting: the CC0 'warehouse' HDRI (pmndrs/assets)
      const et = await texL.loadAsync('tex/env_warehouse.png'); et.colorSpace = THREE.SRGBColorSpace; et.mapping = THREE.EquirectangularReflectionMapping; HG_ENV = pmrem.fromEquirectangular(et).texture; et.dispose(); // 8-bit copy (scaled 1/4) so iPhones light it the same as desktop
    } catch (e) { console.warn('hangar env', e) }
    try { HG_BD = await texL.loadAsync('tex/hangar_haven.webp'); HG_BD.colorSpace = THREE.SRGBColorSpace } catch (e) { HG_BD = null } // pre-rendered hangar backdrop
    try { buildHangar(); hgSetShip(SAVE.ship); HG.S.environment = HG_ENV || scene.environment; renderer.compile(HG.S, HG.C) } catch (e) { console.warn(e) }
    setP(1); rmApply(); if (/watch/.test(location.hash) || window.FORCE_WATCH) setTimeout(startWatch, 400); else if (/showcase/.test(location.hash)) setTimeout(startShowcase, 400);
  } catch (e) { console.error(e); T.textContent = 'Something failed to load. Check your connection and reload. (' + (e && e.message || e) + ')'; return }
  requestAnimationFrame(t => { last = t; frame(t) });
  setTimeout(() => { $('load').classList.add('off'); show('title', true); show('credits', true); $('tCamp').textContent = SAVE.started ? 'Continue Campaign' : 'Campaign' }, 250);
  if (QS.has('auto')) setTimeout(() => startMode(QS.get('auto')), 600);
}
// test hook
window.__nl = { PIP: () => PIP, tgts: () => targetables(), hitP: (p, d) => hitPart(p, d, PLAYER, p.wpos), fireBolt, useRepair, xpFor: r => xpFor(r), partVis: (c, p, f) => (capWorld(c, p.off, p.wpos), partVisible(c, p, f)), capDieT: c => capDie(c, PLAYER), spawnTest: k => spawnShip({ type: k, fac: 'dom', team: 1, pos: PLAYER.pos.clone() }), GAME, SAVE, SHIPS_LIVE, CAPS, P: () => PLAYER, step, startMode, enterSystem, spawnPack, renderer, scene, cam, KEY, PRESS, IN, CUR: () => CUR, openMap, openStation, toTitle, save, hitPart, TB, killShip, startJump, OBST, CHUNKS, baseHit, SYS, jumpNow: k => { const from = CUR.id; enterSystem(k); const g = CUR.gates.find(x => x.gt.to === from) || CUR.gates[0]; spawnPlayer(g.gt.pos.clone().addScaledVector(g.n, 160), g.gt.pos.clone().addScaledVector(g.n, 2000), 100) }, evStart, EV: () => EV, PODS, BOLTS, MINES, MISSILES, WS, HG: () => HG, startDock, openStation, rockHit, fireMissile, say, info: () => ({ calls: renderer.info.render.calls, tris: renderer.info.render.triangles, progs: renderer.info.programs.length }) };
Object.assign(window, { extraMissions, acceptMission, rankOf });
// ================= preview: watch mode (#watch) =================
// Opens straight into a Fleet Battle flown by the computer, with a short list of what's new in this build.
const CHANGES = [
  'Stations rebuilt: proper plated hulls with panels at true scale, lit window decks on the hub and ring, faction-coloured trim, structural frames, cargo pods and antennas from real sci-fi kit models, blinking navigation lights and floodlights',
  'Docking bay is now a real hangar tunnel built from the same kit as the station interior: plated floor, windowed walls, work lights and crates',
  'Docking is a three-shot cinematic: a wide shot of the station, a long-lens shot from the bay mouth as you come down the runway, then a chase shot into the bay. Tap or press a key to skip',
  'Launching gets its own shot: a camera outside the bay watches you fly out, then hands back to the chase camera',
  'Tail Gun: every ship now has a belly turret that locks on and fires by itself at fighters behind or below you, up close only (450 m)',
  'Warship shields come first: a blue shield covers the whole ship and shots splash off it. Only the shield generators can be targeted and hit until they are all down, then the turrets, beams and reactor open up',
  'Four new shield generators (two on the deck, two on the belly), built from real sci-fi kit pieces: emitter pylons, spinning rings and a crackling energy core',
  'Targeting and auto-fire now check the real hull shape, so they only lock onto parts you can actually hit',
  'Emergency Repair is now a built-in ability, not an item: it fires by itself below 30% hull (or press Repair), refills your shields, repairs 45% of the hull, then recharges in 45 s. Leftover nanobots and batteries were refunded as credits',
  'Shields rebuild a little sooner and faster after a hit',
];
function startWatch() {
  const p = document.createElement('div'); p.id = 'newPanel';
  p.innerHTML = `<b>New In This Build</b><ul>${CHANGES.map(c => `<li>${c}</li>`).join('')}</ul><div class="np-row"><button class="btn sm" id="npPlay">Take Over</button><button class="btn sm alt" id="npHide">Hide</button></div>`;
  document.body.appendChild(p);
  const takeOver = () => { window.__bot = 0; window.__watch = 0; p.remove(); unlockAudio(); removeEventListener('keydown', onKey, true); cv.removeEventListener('pointerdown', takeOver) };
  const onKey = e => { if (!/^(F\d+|Tab|Alt|Control|Meta|Shift)$/.test(e.key)) takeOver() };
  $('npHide').onclick = takeOver; $('npPlay').onclick = takeOver; // hiding the panel also hands you the controls
  addEventListener('keydown', onKey, true); cv.addEventListener('pointerdown', takeOver); // so does pressing a key or clicking the game
  addEventListener('pointerdown', unlockAudio, { once: true });
  window.__watch = 1; startMode('battle'); window.__bot = 1;
  setInterval(() => { if (window.__watch && GAME.battle && GAME.battle.won && !GAME.wr) { GAME.wr = 1; setTimeout(() => { GAME.wr = 0; show('dlg', false); startMode('battle'); window.__bot = 1 }, 6000) } }, 1000);
}
// Showcase mode (#showcase): used by the studio's Game Showcase page. Same computer-flown Fleet Battle as #watch, without the build notes.
function startShowcase() {
  document.documentElement.classList.add('showcase');
  const st = document.createElement('style'); st.textContent = '#hint{display:none!important}'; document.head.appendChild(st);
  // arcade-style attract demo: the computer flies a Fleet Battle and works through every move, with a caption for each
  const cap = (t, s = '') => { try { if (parent !== window) parent.postMessage({ jssCap: { t, s } }, '*') } catch (e) { } };
  window.__watch = 1; startMode('battle'); window.__bot = 1;
  let t0 = performance.now(), i = 0, misT = 4, boostT = 0;
  const SCRIPT = [
    [1, () => cap('Fleet Battle', 'Capital ships trade broadsides while fighters dogfight')],
    [6, () => { PRESS.add('tgt'); cap('Target Lock', 'Cycle targets, lead the shot') }],
    [11, () => { boostT = 2.5; cap('Afterburner', 'Burn in to close the gap') }],
    [16, () => { PRESS.add('evade'); cap('Evasive Roll', 'Shakes off locked missiles') }],
    [22, () => { PRESS.add('view'); cap('Cockpit View', 'Fly it from the pilot’s seat') }],
    [29, () => { PRESS.add('view'); if (PLAYER) PLAYER.hp = M.min(PLAYER.hp, PLAYER.hpMax * .6); }],
    [30, () => { if (PLAYER) PLAYER.repCd = 0; PRESS.add('rep'); cap('Emergency Repair', 'Recharges on its own. Fires by itself when the hull runs low') }],
    [36, () => { if (GAME.battle) GAME.battle.bp = 1e6; PRESS.add('hero'); cap('Hero Ship', 'Fill the Hero meter and call in the Vanguard') }],
    [44, () => { PRESS.add('evade'); boostT = 2 }],
  ];
  setInterval(() => {
    const t = (performance.now() - t0) / 1000;
    if (GAME.battle && GAME.battle.won && !GAME.wr) { GAME.wr = 1; cap('Battle Won', 'The fleet holds the line'); setTimeout(() => { GAME.wr = 0; show('dlg', false); startMode('battle'); window.__bot = 1; t0 = performance.now(); i = 0 }, 6000) }
    while (i < SCRIPT.length && t >= SCRIPT[i][0]) SCRIPT[i++][1]();
    if (PLAYER) { if (PLAYER.hp < PLAYER.hpMax * .3) PLAYER.hp = PLAYER.hpMax * .5; // the demo pilot never goes down
      misT -= .25; if (misT <= 0 && PLAYER.lockT >= 1) { if (PLAYER.misN <= 0) PLAYER.misN = 2; PRESS.add('mis'); misT = 7; if (!startShowcase.mis) { startShowcase.mis = 1; cap('Missiles', 'Hold the target to lock, then fire') } } }
    boostT -= .25; IN.boost = boostT > 0;
  }, 250);
}
boot();
