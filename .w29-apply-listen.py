#!/usr/bin/env python3
"""Round 17102 (w29): a sentence another pass wrapped in lang=en still answers in the chosen language."""
import glob, os, sys
cwd = os.path.abspath(sys.argv[1] if len(sys.argv) > 1 else os.getcwd())
path = os.path.join(cwd, sorted(glob.glob(os.path.join(cwd, 'app-1.*.js')))[0])
s = open(path, encoding='utf-8').read()
old = '      for (var ei = 0; ei < els.length && !el; ei++) { var cur = isH ? els[ei].innerHTML : els[ei].textContent; if (cur === r[2] || cur === r[3] || cur === r[4]) el = els[ei]; }'
new = '''      for (var ei = 0; ei < els.length && !el; ei++) {
        var cur = isH ? els[ei].innerHTML : els[ei].textContent;
        /* Round 17102 (w29): a row applies only when the element still holds one of the three sentences it knows, and
           another pass now wraps Latin runs inside a sentence in <span lang="en"> - so the element stopped matching and
           the sentence stayed English on a Hindi page (measured: .listen-limit read "Screen-off YouTube playback isn't
           available in this app." in both Hindi and Gujarati, wrapped in lang="en"). The comparison ignores those
           wrappers, so the row still finds its own sentence. */
        if (isH) cur = String(cur || '').replace(/<span lang="en">/g, '').replace(/<\\/span>/g, '');
        if (cur === r[2] || cur === r[3] || cur === r[4]) el = els[ei];
      }'''
assert s.count(old) == 1, s.count(old)
open(path, 'w', encoding='utf-8', newline='\n').write(s.replace(old, new))
print('patched ' + os.path.basename(path))
