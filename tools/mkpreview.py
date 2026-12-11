#!/usr/bin/env python3
"""Makes the preview copy of the game page from the built index.html.
Usage: mkpreview.py <repo dir> <out dir> <commit that holds the .glb models>
The preview differs from the game in three ways: it opens in watch mode, it loads the five .glb models from
jsDelivr at a pinned commit (the preview holds no .glb files), and it carries the QA tour (#qa-tour)."""
import sys, os
repo, out, pin = sys.argv[1], sys.argv[2], sys.argv[3]
s = open(os.path.join(repo, 'index.html'), encoding='utf-8').read()
head = "<head><script>if(!/^#qa-/.test(location.hash))window.FORCE_WATCH=1</script>"
assert s.index('<head>') < 200; s = s.replace('<head>', head, 1)
a = "gltfL.loadAsync('models/' + k + '.glb')"
b = "gltfL.loadAsync('https://cdn.jsdelivr.net/gh/Jakey-Snakey-Studios/void-ace@%s/models/' + k + '.glb')" % pin
assert s.count(a) == 1; s = s.replace(a, b)
tour = open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'qa_tour.js'), encoding='utf-8').read()
assert s.rstrip().endswith('</body>\n</html>') or '</body>' in s
i = s.rindex('</body>'); s = s[:i] + '<script>\n' + tour + '</script>\n' + s[i:]
os.makedirs(out, exist_ok=True); open(os.path.join(out, 'index.html'), 'w', encoding='utf-8').write(s)
print('wrote', os.path.join(out, 'index.html'), len(s.encode()), 'bytes')
