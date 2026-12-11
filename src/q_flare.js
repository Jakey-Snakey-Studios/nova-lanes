// ================= sun lens flare (Dec 10 graphics pass) =================
// Drawn on the 2D overlay after the 3D frame: a hot core, slow starburst rays, a thin anamorphic streak and
// tinted ghost discs along the line through the screen centre. It fades in and out (never pops), and dims when the
// sun goes behind the planet, a warship or a station. Reduced Motion keeps the core and drops the rays and ghosts.
const FL = { a: 0, t: 0 }, _fs1 = new THREE.Vector3(), _fs2 = new THREE.Vector3(), _fray = new THREE.Ray();
function sunBlocked(dir) {
  _fray.origin.copy(cam.position); _fray.direction.copy(dir);
  const sp = CUR && CUR.planet, pl = SYS[CUR.id] && SYS[CUR.id].planet;
  if (sp && pl) { if (_fray.intersectsSphere(new THREE.Sphere(sp.position, pl.r * 1.01))) return 1 }
  for (const c of CAPS) if (c.alive !== false && c.g) { const r = M.max(c.L || 400, c.w || 0) * .42; if (_fray.intersectsSphere(new THREE.Sphere(c.pos || c.g.position, r))) return .85 }
  for (const s of CUR.stations || []) { const o = s.obj || s; if (o.position && _fray.intersectsSphere(new THREE.Sphere(o.position, 120))) return .7 }
  return 0;
}
function drawFlare(dt) {
  if (!CUR || !SYS[CUR.id] || GAME.hangar || GAME.mode === 'title') { FL.a = 0; return }
  const sys = SYS[CUR.id], dir = _fs1.copy(sys.sun[1]).normalize();
  _fs2.copy(cam.position).addScaledVector(dir, 1e5);
  const [x, y, on, behind] = proj(_fs2);
  const fwd = cam.getWorldDirection(_fs2).dot(dir);
  const want = behind || fwd < .35 ? 0 : (1 - sunBlocked(dir)) * clamp((fwd - .35) / .3, 0, 1) * (on ? 1 : clamp(1 - (M.max(-x, x - W, -y, y - H, 0)) / (M.min(W, H) * .25), 0, 1));
  FL.a += (want - FL.a) * (1 - M.exp(-dt * 9)); FL.t += dt; if (FL.a < .01) return;
  const col = new THREE.Color(sys.sun[0]), r = col.r * 255 | 0, g = col.g * 255 | 0, b = col.b * 255 | 0, S = M.min(W, H), a = FL.a, rm = RM();
  oc.save(); oc.globalCompositeOperation = 'lighter';
  // hot core and halo
  let gr = oc.createRadialGradient(x, y, 0, x, y, S * .22);
  gr.addColorStop(0, `rgba(255,255,255,${.85 * a})`); gr.addColorStop(.05, `rgba(${r},${g},${b},${.55 * a})`); gr.addColorStop(.3, `rgba(${r},${g},${b},${.12 * a})`); gr.addColorStop(1, 'rgba(0,0,0,0)');
  oc.fillStyle = gr; oc.fillRect(x - S * .22, y - S * .22, S * .44, S * .44);
  // anamorphic streak
  gr = oc.createLinearGradient(x - S * .9, y, x + S * .9, y);
  gr.addColorStop(0, 'rgba(0,0,0,0)'); gr.addColorStop(.5, `rgba(${(r + 255) >> 1},${(g + 255) >> 1},255,${.28 * a})`); gr.addColorStop(1, 'rgba(0,0,0,0)');
  oc.fillStyle = gr; oc.fillRect(x - S * .9, y - 1.5, S * 1.8, 3);
  if (!rm) {
    // starburst: eight thin rays turning very slowly
    oc.translate(x, y); oc.rotate(FL.t * .03);
    for (let i = 0; i < 8; i++) { oc.rotate(TAU / 8); const L = S * (i % 2 ? .1 : .17); gr = oc.createLinearGradient(0, 0, L, 0); gr.addColorStop(0, `rgba(255,255,255,${.3 * a})`); gr.addColorStop(1, 'rgba(255,255,255,0)'); oc.fillStyle = gr; oc.fillRect(0, -.8, L, 1.6) }
    oc.rotate(-FL.t * .03 - TAU); oc.translate(-x, -y);
    // ghosts on the line through the centre, fainter the further they sit from the sun
    const cx = W / 2, cy = H / 2, G = [[.55, .035, [120, 180, 255], .16], [.85, .06, [180, 255, 200], .11], [1.25, .02, [255, 200, 120], .2], [1.6, .09, [140, 120, 255], .08], [2.0, .045, [255, 150, 120], .11]];
    for (const [t, rr, c, al] of G) { const gx = x + (cx - x) * t, gy = y + (cy - y) * t, R = S * rr; gr = oc.createRadialGradient(gx, gy, R * .2, gx, gy, R); gr.addColorStop(0, `rgba(${c[0]},${c[1]},${c[2]},${al * .25 * a})`); gr.addColorStop(.8, `rgba(${c[0]},${c[1]},${c[2]},${al * a})`); gr.addColorStop(1, 'rgba(0,0,0,0)'); oc.fillStyle = gr; oc.beginPath(); oc.arc(gx, gy, R, 0, TAU); oc.fill() }
  }
  oc.restore();
}
