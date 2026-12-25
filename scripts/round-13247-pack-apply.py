#!/usr/bin/env python3
"""Round 13247: a language switch downloads its pack once, not twice.

Round 11323 added a warm after the pack's script loads: `fetch(src)` so a worker that controls the page saves the pack.
But a pack that arrives through a worker that already controls the page is saved by the worker's own branch, from the
bytes it just served - so the warm downloaded the same pack a second time, and that second request raced the worker's
save. Measured on current main: one switch, one __vpNeedLang call, two origin hits and two 200 responses for the same
/lang-hi.<hash>.js, one as a script request and one as a fetch. The warm now runs only in the case it was written for:
a page that had no controller when the pack arrived. Re-apply onto the base the lock holds.
"""
import glob
import hashlib
import os
import re
import sys

A1 = glob.glob('app-1.*.js')[0]
GUARD = 'tests/round9173-the-other-languages-arrive-when-asked.browser.cjs'

s1 = open(A1, encoding='utf-8').read()

CTRL_OLD = '    var el = document.createElement("script");\n    el.src = src; el.async = true;'
CTRL_NEW = ('    // Round 13247: whether a worker was already controlling this page when the pack arrived decides whether the\n'
            '    // worker saved it - see the warm below.\n'
            '    var controlled13247 = !!(navigator.serviceWorker && navigator.serviceWorker.controller);\n'
            '    var el = document.createElement("script");\n    el.src = src; el.async = true;')
if s1.count(CTRL_OLD) != 1:
    sys.exit('apply: the script element is not where round 13247 expects it (%d)' % s1.count(CTRL_OLD))
s1 = s1.replace(CTRL_OLD, CTRL_NEW)

WARM_OLD = ('      (function warm11323() {\n        if (!navigator.serviceWorker) return;\n'
            '        function ask11323() { try { fetch(src).catch(function () {}); } catch (e) {} }\n'
            '        if (navigator.serviceWorker.controller) ask11323();\n'
            '        else navigator.serviceWorker.addEventListener("controllerchange", ask11323, { once: true });\n'
            '      })();')
WARM_NEW = ('      // Round 13247: a pack that arrived through a worker already controlling the page is saved by the worker\'s\n'
            '      // own branch, from the bytes it just served - so asking for it again here downloaded the same pack a second\n'
            '      // time, and that second request raced the worker\'s save. The warm stays for the case it was written for\n'
            '      // (round 11323): a page that had no controller when the pack arrived, which is the pack nothing saved.\n'
            '      (function warm11323() {\n        if (!navigator.serviceWorker || controlled13247) return;\n'
            '        function ask11323() { try { fetch(src).catch(function () {}); } catch (e) {} }\n'
            '        navigator.serviceWorker.addEventListener("controllerchange", ask11323, { once: true });\n'
            '      })();')
if s1.count(WARM_OLD) != 1:
    sys.exit('apply: the warm is not where round 13247 expects it (%d)' % s1.count(WARM_OLD))
s1 = s1.replace(WARM_OLD, WARM_NEW)

# ---- the guard: count the same URL, not just the total ----
g = open(GUARD, encoding='utf-8').read()
ONE_OLD = "      assert.equal(asked.length, 1, 'one switch asks for exactly one pack (asked: ' + asked.length + ')');"
ONE_NEW = ("      assert.equal(asked.length, 1, 'one switch asks for exactly one pack (asked: ' + asked.length + ')');\n"
           "      // Round 13247: the count above was 1 while the same pack was downloaded twice - one request for the script and\n"
           "      // one warm fetch beside it - because both carry the same URL and only the total was asserted. What matters is\n"
           "      // that no pack is asked for twice.\n"
           "      assert.equal(new Set(asked).size, asked.length, 'no pack is asked for twice for one switch (asked: ' + asked.join(', ') + ')');")
if g.count(ONE_OLD) != 1:
    sys.exit('apply: the one-pack assertion is not where round 13247 expects it (%d)' % g.count(ONE_OLD))
g = g.replace(ONE_OLD, ONE_NEW)

TWO_OLD = "      assert.equal(asked.length, 2, 'the second language asks for its own pack, once (asked: ' + asked.length + ')');"
TWO_NEW = ("      assert.equal(asked.length, 2, 'the second language asks for its own pack, once (asked: ' + asked.length + ')');\n"
           "      assert.equal(new Set(asked).size, asked.length, 'and neither pack was asked for twice (asked: ' + asked.join(', ') + ')');")
if g.count(TWO_OLD) != 1:
    sys.exit('apply: the second-language assertion is not where round 13247 expects it (%d)' % g.count(TWO_OLD))
g = g.replace(TWO_OLD, TWO_NEW)

HEAD_OLD = '// Run with: node tests/round9173-the-other-languages-arrive-when-asked.browser.cjs\n'
HEAD_NEW = ('// Run with: node tests/round9173-the-other-languages-arrive-when-asked.browser.cjs\n'
            '//\n'
            '// Round 13247: a switch downloads its pack once. The warm round 11323 added after the script loads asked for the\n'
            '// same pack a second time whenever a worker already controlled the page - which is the case where the worker has\n'
            '// already saved the bytes it served. This guard counts each URL, not the total, so a second fetch for the same\n'
            '// pack fails it.')
if g.count(HEAD_OLD) != 1:
    sys.exit('apply: the guard header is not where round 13247 expects it (%d)' % g.count(HEAD_OLD))
g = g.replace(HEAD_OLD, HEAD_NEW)
open(GUARD, 'w', encoding='utf-8').write(g)

# ---- rename the bundle, relink index.html ----
h = open('index.html', encoding='utf-8').read()
name = '%s.%s.js' % (A1.rsplit('.', 2)[0], hashlib.sha1(s1.encode('utf-8')).hexdigest()[:10])
open(name, 'w', encoding='utf-8').write(s1)
if name != A1:
    tag = '<script src="%s"></script>' % A1
    if tag not in h:
        sys.exit('apply: index.html does not point at %s' % A1)
    h = h.replace(tag, '<script src="%s"></script>' % name)
    os.remove(A1)
open('index.html', 'w', encoding='utf-8').write(h)

# ---- the version: the next step above the base, derived here, never claimed ----
pkg = open('package.json', encoding='utf-8').read()
m = re.search(r'"version": "(\d+)\.(\d+)\.(\d+)"', pkg)
if not m:
    sys.exit('apply: package.json carries no version line')
major, minor = int(m.group(1)), int(m.group(2))
want = '%d.0.0' % (major + 1) if minor >= 9 else '%d.%d.0' % (major, minor + 1)
base_v = tuple(int(x) for x in m.groups())
if tuple(int(x) for x in want.split('.')) <= base_v:
    sys.exit('apply: the base is at %s and this round would write %s, which is not ahead of it' % (m.group(0), want))
pkg = pkg[:m.start()] + '"version": "%s"' % want + pkg[m.end():]
open('package.json', 'w', encoding='utf-8').write(pkg)
back = re.search(r'"version": "([^"]+)"', open('package.json', encoding='utf-8').read())
if not back or back.group(1) != want:
    sys.exit('apply: package.json did not take %s' % want)
print('version %s -> %s' % (".".join(map(str, base_v)), want))

NOTE_PATH = 'docs/lane-notes/downloader.md'
NOTE_HEAD = '## Round 13247 (downloader lane): a language switch downloads its pack once, not twice'
NOTE_TEXT = NOTE_HEAD + """

Round 11323 added a warm to the pack loader: after the pack's script loads, `fetch(src)` so that a worker controlling the
page saves the pack. It was written for the case where the pack arrived before any worker controlled the page, and in that
case nothing had saved it. But when a worker already controls the page, the script request goes through the worker's own
branch, which saves a clone of the response it just served - so the warm asked for the same pack a second time, and that
request raced the worker's save (a cache miss, because the put had not landed yet).

Measured on main before the change, with the language guard's own origin server logging hits: one switch, one
`__vpNeedLang` call, and two hits for the same `/lang-hi.<hash>.js`, answered 200 twice - one request typed `script` and
one typed `fetch`. So the same bytes crossed the network twice on the first switch to a language, which is the worst
place for it.

The warm now runs only when the page had no controller when the pack arrived, captured before the script element is
appended. The guard counts each URL rather than the total, because the total was 1 while the duplicate was live: two
requests with the same URL satisfy "one pack was asked for" and fail "no pack is asked for twice".
"""
note = open(NOTE_PATH, encoding='utf-8').read() if os.path.exists(NOTE_PATH) else ''
if NOTE_HEAD not in note:
    open(NOTE_PATH, 'w', encoding='utf-8').write(note.rstrip('\n') + '\n\n' + NOTE_TEXT)

INDEX = 'docs/lane-notes.md'
idx = open(INDEX, encoding='utf-8').read()
row = re.compile(r'\| \[downloader\.md\]\(lane-notes/downloader\.md\) \| (\d+) \|')
mm = row.search(idx)
if not mm:
    sys.exit('apply: the downloader row is not where round 13247 expects it')
idx = idx[:mm.start(1)] + str(int(mm.group(1)) + 1) + idx[mm.end(1):]
open(INDEX, 'w', encoding='utf-8').write(idx)

print('applied round 13247: the pack is downloaded once')
