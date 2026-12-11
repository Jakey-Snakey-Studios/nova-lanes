#!/usr/bin/env python3
"""Makes next/nogl.html: the real test build with the 3D drawing swapped for a stand-in that draws nothing.
Usage: mknogl.py <repo dir>      (after mkstage.py)
Why: a browser with no graphics card cannot start the game, so its menus could only be looked at as hand-made copies.
This page runs the real game code (title, hangar, every station tab, Pause, Settings, the HUD, flight logic), with a black
picture where the 3D view would be. Everything on it that is text, a button or a panel is the real thing.
It is the staged page with three changes:
  - the import map points 'three' at next/nogl_three.js, which is the real library with a renderer that draws nothing;
  - sound is always off;
  - ?touch=1 makes the game treat the browser as a touch screen, ?seed=rich starts from a pilot with money, ships and progress
    (nothing is ever saved from this page).
next/frame.html?w=844&h=390&src=<page> shows any page in a box of that size, for phone and tablet sizes on a desktop browser.
Examples:  next/frame.html?w=1133&h=744&src=nogl.html%3Fdev%3Dipad-mini-6%26touch%3D1%26seed%3Drich
           next/frame.html?w=844&h=390&src=nogl.html%3Ftouch%3D1%26seed%3Drich"""
import sys, os, json
repo = sys.argv[1]
p = lambda *a: os.path.join(repo, *a)
s = open(p('next', 'index.html'), encoding='utf-8').read()
old = '{"imports":{"three":"./lib/three.module.min.js","three/addons/":"./lib/jsm/"}}'
assert s.count(old) == 1
import time
s = s.replace(old, '{"imports":{"three":"./next/nogl_three.js?v=%d","three/addons/":"./lib/jsm/"}}' % int(time.time()))  # the ?v= keeps a browser from using an older copy
rich = {"v": 1, "rep": {"coal": 42, "trd": 30, "pir": -60, "dom": -80}, "name": "Ace", "cash": 2500000, "ship": "lancer",
        "owned": ["striker", "lancer", "challenger", "omen", "northstar"], "upg": {"gun": 3, "shd": 5, "hull": 2, "eng": 1, "mis": 2, "cargo": 1},
        "nano": 3, "bat": 2, "sys": "haven", "st": "haven_st", "mission": None, "done": 14, "kills": 120, "xp": 9000, "story": 9, "storyV2": 1, "started": 1, "crV2": 1, "supV2": 1, "xpV2": 1,
        "set": {"diff": 1, "music": .7, "sfx": .9, "invert": 0, "shake": 1, "glow": 1, "aim": 1, "sens": 1, "auto": 1, "view": 0, "copilot": 1, "chat": 1, "assist": 1}}
pre = ("<script>/* no-3D test page (tools/mknogl.py) */(function(){var q=new URLSearchParams(location.search);"
       "try{window.AudioContext=undefined;window.webkitAudioContext=undefined;HTMLMediaElement.prototype.play=function(){return Promise.resolve()}}catch(e){}"
       "if(q.get('touch')==='1')window.ontouchstart=null;"
       "if(q.get('seed')==='rich'){var R=" + json.dumps(json.dumps(rich)) + ",g=Storage.prototype.getItem;Storage.prototype.getItem=function(k){return k==='novalanes1'?R:g.call(this,k)}}"
       "window.addEventListener('error',function(e){var d=document.getElementById('noglErr')||document.body.appendChild(Object.assign(document.createElement('div'),{id:'noglErr'}));"
       "d.style.cssText='position:fixed;left:0;bottom:0;z-index:99999;background:#400;color:#fff;font:12px monospace;padding:2px 6px;max-width:100vw';d.textContent='Script error: '+e.message+' @'+e.lineno});"
       "})()</script>")
i = s.index('</script>', s.index('<head>')) + 9  # after the staging page's own head script
s = s[:i] + pre + s[i:]
open(p('next', 'nogl.html'), 'w', encoding='utf-8').write(s)

open(p('next', 'nogl_three.js'), 'w', encoding='utf-8').write(r'''// The real three.js with a renderer that draws nothing, for next/nogl.html (made by tools/mknogl.py; not part of the game).
export * from '../lib/three.module.min.js';
// anything not listed below: a value that can be called, built, read from and used as a number (0) without complaint
const hole = () => { const f = function () { return p }; const p = new Proxy(f, { get(t, k) { if (k === Symbol.toPrimitive) return () => 0; if (k === 'then') return undefined; if (k === Symbol.iterator) return function* () { }; return p }, apply() { return p }, construct() { return p }, set() { return true } }); return p };
export class WebGLRenderer {
  constructor(o = {}) {
    const cv = o.canvas || document.createElement('canvas'); let w = cv.width || 300, h = cv.height || 150, pr = 1, rt = null;
    const base = {
      isWebGLRenderer: true, coordinateSystem: 2000, domElement: cv, autoClear: true, toneMapping: 0, toneMappingExposure: 1, outputColorSpace: 'srgb', localClippingEnabled: false, sortObjects: true,
      shadowMap: { enabled: false, type: 0 }, xr: { enabled: false, isPresenting: false, addEventListener() { }, getCamera() { } },
      info: { reset() { }, render: { calls: 0, triangles: 0, frame: 0 }, memory: { textures: 0, geometries: 0 }, programs: [] },
      capabilities: { isWebGL2: true, maxTextureSize: 4096, maxCubemapSize: 4096, maxSamples: 4, getMaxAnisotropy: () => 1, precision: 'highp' },
      properties: { get: () => ({}), remove() { } }, extensions: { get: () => null, has: () => false },
      getContext: () => hole(),
      getPixelRatio: () => pr, setPixelRatio: v => { pr = v }, getSize: v => v.set(w, h), setSize: (a, b) => { w = a; h = b },
      getDrawingBufferSize: v => v.set(w * pr, h * pr), getRenderTarget: () => rt, setRenderTarget: t => { rt = t || null },
      getActiveCubeFace: () => 0, getActiveMipmapLevel: () => 0, getClearColor: c => c, getClearAlpha: () => 1,
      getViewport: v => v, getScissor: v => v, getScissorTest: () => false,
      render() { }, compile() { return new Set() }, compileAsync: async () => { }, clear() { }, setClearColor() { }, setClearAlpha() { }, dispose() { }, initTexture() { }, setAnimationLoop() { }, readRenderTargetPixels() { },
    };
    return new Proxy(base, { get: (t, k) => k in t ? t[k] : (typeof k === 'symbol' ? undefined : (t[k] = hole())), set: (t, k, v) => { t[k] = v; return true } });
  }
}
''')

open(p('next', 'frame.html'), 'w', encoding='utf-8').write('''<!doctype html><html><head><meta charset="utf-8"><title>Void Ace Size Frame</title></head>
<body style="margin:0;background:#333"><script>
// shows a page from this folder in a box of the asked size: frame.html?w=844&h=390&src=nogl.html%3Ftouch%3D1  (made by tools/mknogl.py)
const q = new URLSearchParams(location.search), src = q.get('src') || 'nogl.html';
if (/^[a-z_]+\\.html(\\?[^:]*)?(#[a-z-]*)?$/.test(src)) { const f = document.createElement('iframe'); f.src = src; f.style.cssText = 'border:0;display:block;width:' + (+q.get('w') || 1133) + 'px;height:' + (+q.get('h') || 744) + 'px'; document.body.appendChild(f) }
</script></body></html>
''')
print('wrote next/nogl.html, next/nogl_three.js, next/frame.html')
