/* Tour mode for test pages and the private preview (not part of the game build).
   Flies through every system on a real screen, 12 s each, with a label that names the system and the frame rate,
   and shows any script error. D.E.N.I.S.E.'s first-visit line plays in each system, so the tour is also the
   listening test for new lines.
   #qa-story walks story chapters 8 onward (Acts 2 and 3), #qa-storyall walks all of them: each chapter is accepted, flown to and
   finished, so its scenes, objective and banners show. About 25 s a chapter.
   Ways in: the "Tour The 24 Systems" button on the preview's New In This Build panel, or the address ending
   #qa-tour. #qa-<system id> jumps to one system and stays there. #qa-hold starts a campaign and waits, for
   driving by hand through window.__nl (jumpNow and friends).
   Nothing is saved while it runs: it switches off saving first and works on the pilot in memory only.
   Silent runs: add -mute to the address (#qa-tour-mute, #qa-hold-mute, #qa-<system id>-mute). A browser driven by a
   test tool is always silent. Jacob, Dec 11: sound from a game he could not see startled him, so anything run out
   of sight stays muted. The label says "muted" when sound is off.
   It only uses the game's own paths: start a campaign, press the station's Launch button, then the jumpNow test hook. */
(function () {
  var started = 0;
  var MUTE = !!navigator.webdriver || /^#qa-[a-z-]*-mute$/.test(location.hash || '');
  if (MUTE) { // no sound at all: the game never gets an audio engine, and music elements never play
    try { window.AudioContext = undefined; window.webkitAudioContext = undefined } catch (e) { }
    try { HTMLMediaElement.prototype.play = function () { return Promise.resolve() } } catch (e) { }
  }
  function byId(id) { return document.getElementById(id) }
  function go(which) {
    if (started) return; started = 1;
    try { Storage.prototype.setItem = function () { } } catch (e) { }
    var lab = document.createElement('div');
    lab.style.cssText = 'position:fixed;left:50%;top:8px;transform:translateX(-50%);z-index:99999;background:#000c;color:#ffd36a;font:700 16px system-ui;padding:6px 14px;border:1px solid #ffd36a;pointer-events:none;white-space:nowrap;max-width:96vw;overflow:hidden;text-overflow:ellipsis';
    document.body.appendChild(lab);
    var errs = [], fps = 0, fc = 0, ft = performance.now(), txt = 'Tour: loading';
    window.addEventListener('error', function (e) { errs.push(e.message) });
    window.addEventListener('unhandledrejection', function (e) { errs.push(String(e.reason && e.reason.message || e.reason)) });
    (function tick(t) { fc++; if (t - ft >= 1000) { fps = Math.round(fc * 1000 / (t - ft)); fc = 0; ft = t } requestAnimationFrame(tick) })(ft);
    setInterval(function () { lab.textContent = txt + ' | ' + fps + ' fps' + (MUTE ? ' | muted' : '') + (errs.length ? ' | ' + errs.length + ' errors: ' + String(errs[0]).slice(0, 70) : '') }, 250);
    (function wait() {
      var n = window.__nl, ld = byId('load');
      if (!n || !ld || !ld.classList.contains('off')) return setTimeout(wait, 500);
      try { run(n, which) } catch (e) { errs.push('tour: ' + (e && e.message || e)); txt = 'Tour could not start' }
    })();
    function run(n, which) {
      var all = Object.keys(n.SYS), ids = which === 'tour' ? all : n.SYS[which] ? [which] : [], i = 0, STEP = 12000, free = which === 'hold' || which === 'story' || which === 'storyall';
      window.__qa = { say: function (t) { txt = 'QA ' + t }, errs: errs, fps: function () { return fps } };
      if (!free && !ids.length) { txt = 'Tour: no system called ' + which; return }
      // leave watch mode the way a player does (the panel's own Hide button), then start a campaign on the pilot in memory
      try { var h = byId('npHide'); if (h) h.click() } catch (e) { }
      window.__bot = 0; window.__watch = 0;
      var S = n.SAVE; S.started = 1; S.denSys = {}; S.set.copilot = 1;
      try { n.say.intro = 1 } catch (e) { } // skip the long first-launch speech so the first-visit lines are not talked over
      txt = 'Tour: starting';
      n.startMode('camp');
      // docked now: press the station's own Launch button, then wait until the ship is flying
      setTimeout(function () {
        try { n.commsSkip && n.commsSkip() } catch (e) { }
        try { byId('stLaunch').click() } catch (e) { errs.push('launch: ' + (e && e.message || e)) }
        var t0 = performance.now();
        (function flying() {
          var P = null; try { P = n.P() } catch (e) { }
          var ok = P && P.alive && !n.GAME.docked && !n.GAME.launchCam;
          if (!ok && performance.now() - t0 < 15000) return setTimeout(flying, 300);
          if (which === 'hold') { txt = 'QA: holding'; return }
          if (which === 'story' || which === 'storyall') { setTimeout(function () { story(which === 'story' ? 8 : 0) }, 3000); return }
          setTimeout(step, 5000);
        })();
      }, 1500);
      // story walk: takes each chapter the way a player does (accept, fly to its place, finish), 16 s on the opening and 9 s on the ending,
      // so every scene's subtitles, the objective line and the chapter banners can be read on a real screen and any script error shows on the label
      function story(ch) {
        try { n.gainXP(70000) } catch (e) { }
        (function next() {
          var m = null; S.story = ch; S.mission = null;
          try { n.commsSkip() } catch (e) { }
          try { m = n.storyMission() } catch (e) { errs.push('chapter ' + ch + ': ' + (e && e.message || e)) }
          if (!m) { txt = 'QA Story walk done: ' + ch + ' chapters. Reload the page to play'; return }
          var sys = m.sys, k, pos = m.pos || (m.pts && m.pts[0]) || m.from;
          if (!sys) for (k in n.SYS) if (n.SYS[k].stations.some(function (t) { return t.id === m.to })) sys = k;
          try {
            n.acceptMission(m); n.jumpNow(sys);
            if (pos) { var P = n.P(); P.pos.set(pos.x - 500, pos.y + 60, pos.z - 500); P.vel && P.vel.set(0, 0, 0) }
          } catch (e) { errs.push('chapter ' + ch + ': ' + (e && e.message || e)) }
          txt = 'QA Story ' + ch + ': ' + m.title.replace(/^.*?: /, '') + ' | ' + m.kind + ' in ' + n.SYS[sys].name + ' | opening';
          setTimeout(function () {
            try { n.commsSkip(); if (S.mission) n.completeMission() } catch (e) { errs.push('chapter ' + ch + ' end: ' + (e && e.message || e)) }
            txt = 'QA Story ' + ch + ': ' + m.title.replace(/^.*?: /, '') + ' | ending';
            setTimeout(function () { ch++; next() }, 9000);
          }, 16000);
        })();
      }
      function step() {
        if (i >= ids.length) { txt = 'Tour done: ' + ids.length + ' systems. Reload the page to play'; return }
        var k = ids[i];
        try { n.commsSkip && n.commsSkip() } catch (e) { }
        try { n.jumpNow(k); txt = 'Tour ' + (all.indexOf(k) + 1) + '/' + all.length + ': ' + n.SYS[k].name }
        catch (e) { errs.push(k + ': ' + (e && e.message || e)); txt = 'Tour: ' + k + ' failed' }
        setTimeout(function () { // second half of each stop: turn the ship to show another part of the sky
          try { var P = n.P(); P.q.multiply(new n.THREE.Quaternion().setFromAxisAngle(new n.THREE.Vector3(0, 1, 0), Math.PI * .6)) } catch (e) { }
        }, STEP / 2);
        i++; if (which === 'tour') setTimeout(step, STEP);
      }
    }
  }
  function fromHash() { var m = /^#qa-([a-z-]+?)(-mute)?$/.exec(location.hash || ''); if (m) go(m[1]) }
  window.addEventListener('hashchange', fromHash); fromHash();
  // on the preview: add a Tour button to the New In This Build panel
  if (window.FORCE_WATCH) {
    var tries = 0, iv = setInterval(function () {
      var row = document.querySelector('#newPanel .np-row');
      if (started || ++tries > 240) return clearInterval(iv);
      if (!row) return;
      clearInterval(iv);
      var b = document.createElement('button'); b.className = 'btn sm alt'; b.id = 'npTour'; b.textContent = 'Tour The 24 Systems';
      b.onclick = function () { go('tour') };
      row.style.flexWrap = 'wrap'; b.style.minHeight = '44px'; row.appendChild(b);
    }, 500);
  }
})();
