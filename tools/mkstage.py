#!/usr/bin/env python3
"""Makes the staging copy of the game page: next/index.html, served at <live address>/next/ once pushed.
Usage: mkstage.py <repo dir>
It is the freshly built game with three changes: it reads every file from the folder above (so it uses the live
models, sounds and textures), it never reads or writes the saved pilot (so a test cannot touch a real save; only Crash Notes are kept), and
it carries the QA tour (#qa-tour, #qa-hold, #qa-<system id>). Its offline cache worker is next/sw.js (made by mksw.py), which keeps
its own copy of the files apart from the public game's. Build first with src/build.sh."""
import sys, os
repo = sys.argv[1]
s = open(os.path.join(repo, 'index.html'), encoding='utf-8').read()
# Crash Notes (key jss.diag) are let through, so a crash on the test page can still be read with a three-finger tap.
head = ("<head><base href=\"../\"><script>window.JSS_SW='next/sw.js';try{(function(){var S=Storage.prototype,s=S.setItem,g=S.getItem,r=S.removeItem,ok=function(k){return String(k).indexOf('jss.diag')===0};"
        "S.setItem=function(k,v){if(ok(k))s.call(this,k,v)};S.getItem=function(k){return ok(k)?g.call(this,k):null};"
        "S.removeItem=function(k){if(ok(k))r.call(this,k)}})()}catch(e){}</script>")
assert s.index('<head>') < 200; s = s.replace('<head>', head, 1)
tour = open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'qa_tour.js'), encoding='utf-8').read()
i = s.rindex('</body>'); s = s[:i] + '<script>\n' + tour + '</script>\n' + s[i:]
os.makedirs(os.path.join(repo, 'next'), exist_ok=True)
open(os.path.join(repo, 'next', 'index.html'), 'w', encoding='utf-8').write(s)
print('wrote next/index.html', len(s.encode()), 'bytes')
