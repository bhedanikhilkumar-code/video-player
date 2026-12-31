#!/usr/bin/env python3
"""Round NNNNN (w29): the unwatched badge says the minutes are a total, and the rating line names what it counts."""
import glob, os, sys
root = sys.argv[1] if len(sys.argv) > 1 else '.'
files = sorted(glob.glob(os.path.join(root, 'app-1.*.js')))
assert len(files) == 1, files
f = files[0]
s = open(f, encoding='utf-8', errors='replace').read()
if 'Round 16660' in s:
    print('fix already present'); sys.exit(0)
a = 'txt += " \\u00b7 " + fmtWatch(secs);'
if a not in s:
    a = 'txt += " · " + fmtWatch(secs);'
assert a in s, 'badge anchor not found'
s = s.replace(a, a[:-1] + ' + " " + T("in total");', 1)
b = '"Unwatched badges": ['
i = s.find(b); assert i > 0
s = s[:i] + '"in total": ["\u0915\u0941\u0932 \u092e\u093f\u0932\u093e\u0915\u0930", "\u0a95\u0ac1\u0a32 \u0aae\u0a9f\u0ac0\u0aa8\u0ac7"],\n      ' + s[i:]
c = '$("rbCount").textContent = (rbBack ? (rbFav ? rbBack + " \\u00b7 " + rbFav : rbBack) : rbFav) + (rbCap14663 ? " \\u00b7 " + rbCap14663 : "");'
if c not in s:
    c = '$("rbCount").textContent = (rbBack ? (rbFav ? rbBack + " \u00b7 " + rbFav : rbBack) : rbFav) + (rbCap14663 ? " \u00b7 " + rbCap14663 : "");'
assert c in s, 'rbCount anchor not found'
s = s.replace(c, c + '\n      /* Round 16660 (w29): the number is true of history and favourites, not of every list, and the line did not say so. */\n      if (rbBack) $("rbCount").textContent += " \\u00b7 " + T("Counts history and favourites only.");', 1)
d = '"Unwatched badges": ['
i = s.find(d); assert i > 0
s = s[:i] + '"Counts history and favourites only.": ["\u0938\u093f\u0930\u094d\u095e\u093c \u0907\u0924\u093f\u0939\u093e\u0938 \u0914\u0930 \u092a\u0938\u0902\u0926\u0940\u0926\u093e \u0917\u093f\u0928\u0924\u093e \u0939\u0948.", "\u0aab\u0a95\u0acd\u0aa4 \u0a87\u0aa4\u0abf\u0ab9\u0abe\u0ab8 \u0a85\u0aa8\u0ac7 \u0aae\u0aa8\u0aaa\u0ab8\u0a82\u0aa6 \u0a97\u0aa3\u0ac7 \u0a9b\u0ac7."],\n      ' + s[i:]
open(f, 'w', encoding='utf-8', newline='\n').write(s)
print('patched ' + f)
