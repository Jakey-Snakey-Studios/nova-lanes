/* Preview-only QA tour (not part of the game build).
   Open the preview with #qa-tour to fly through every system on a real screen, 10 s each, with a label that names
   the system, the view and any script errors. #qa-<system id> jumps to one system and stays there.
   #qa-hold starts a campaign and waits, for driving by hand through window.__nl (jumpNow and friends).
   Nothing is saved while it runs: it switches off saving first and works on a throwaway pilot. */
(function () {
  var started = 0;
  function go() {
    var m = /^#qa-([a-z-]+)$/.exec(location.hash || ''); if (!m || started) return; started = 1;
    try { Storage.prototype.setItem = function () { } } catch (e) { }
    var lab = document.createElement('div');
    lab.style.cssText = 'position:fixed;left:50%;top:8px;transform:translateX(-50%);z-index:99999;background:#000c;color:#ffd36a;font:700 17px system-ui;padding:6px 14px;border:1px solid #ffd36a;pointer-events:none;white-space:nowrap';
    document.body.appendChild(lab);
    var errs = [], fps = 0, fc = 0, ft = performance.now(), txt = 'QA: loading';
    window.addEventListener('error', function (e) { errs.push(e.message) });
    window.addEventListener('unhandledrejection', function (e) { errs.push(String(e.reason && e.reason.message || e.reason)) });
    (function tick(t) { fc++; if (t - ft >= 1000) { fps = Math.round(fc * 1000 / (t - ft)); fc = 0; ft = t } requestAnimationFrame(tick) })(ft);
    setInterval(function () { lab.textContent = txt + ' | ' + fps + ' fps | errors ' + errs.length + (errs[0] ? ': ' + errs[0].slice(0, 80) : '') }, 250);
    (function wait() {
      var n = window.__nl, ld = document.getElementById('load');
      if (!n || !ld || !ld.classList.contains('off')) return setTimeout(wait, 500);
      run(n, m[1]);
    })();
    function run(n, which) {
      var S = n.SAVE; S.started = 1; S.denSys = {}; S.set.copilot = 1;
      n.startMode('camp');
      var all = Object.keys(n.SYS), ids = which === 'tour' ? all : n.SYS[which] ? [which] : [], i = 0;
      window.__qa = { say: function (t) { txt = 'QA ' + t }, errs: errs, fps: function () { return fps } };
      if (which === 'hold') { txt = 'QA: holding'; return }
      if (!ids.length) { txt = 'QA: no system called ' + which; return }
      function step() {
        if (i >= ids.length) { txt = 'QA: tour done, ' + ids.length + ' systems'; return }
        var k = ids[i];
        try { n.commsSkip && n.commsSkip() } catch (e) { }
        try { n.jumpNow(k); txt = 'QA ' + (all.indexOf(k) + 1) + '/' + all.length + ' ' + n.SYS[k].name + ' [' + k + '] view A' }
        catch (e) { errs.push(k + ': ' + (e && e.message || e)); txt = 'QA ' + k + ' FAILED' }
        setTimeout(function () {
          try { var P = n.P(); P.q.multiply(new n.THREE.Quaternion().setFromAxisAngle(new n.THREE.Vector3(0, 1, 0), Math.PI * .6)); txt = txt.replace('view A', 'view B') } catch (e) { }
        }, 5000);
        i++; if (which === 'tour') setTimeout(step, 10000);
      }
      setTimeout(step, 3000);
    }
  }
  window.addEventListener('hashchange', go); go();
})();
