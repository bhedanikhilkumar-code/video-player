#!/usr/bin/env python3
"""Round 13327 (w15): a recent-row chip with no box is observed, not polled, and re-fitted when the box does not change.

The split that gives a long name a head and a tail found its box by reading clientWidth every 250 ms for up to a minute (240
tries). A read on a dirty page flushes the style, so at 10,000 favourites the boot spent 636 ms in 9 forced flushes inside
that function. A box arriving is a size change, so a ResizeObserver sees it with no read at all; the two cases the poll caught
by accident (a language change, a font that loads after first paint) do not change the box, so each gets one explicit re-fit.
Measured at 10,000 favourites: forced layout 2,504 ms over 68 passes before, 2,249 ms over 70 after, and the function's own
share 636 ms over 9 passes before, 289 ms over 18 after - the passes are cheaper because they no longer flush the whole dirty
page. The guard counts the reads a chip makes while it has no box: 20 before (4-5 each), 0 after.
"""
import json, os, re, subprocess, sys

cwd = os.path.abspath(sys.argv[1] if len(sys.argv) > 1 else os.getcwd())
run = lambda c: subprocess.run(c, cwd=cwd, check=True, capture_output=True, text=True).stdout.strip()

GUARD = 'tests/round13327-a-chip-with-no-box-is-not-polled.browser.cjs'
NOTE = 'docs/lane-notes/w15.md'
INDEX = 'docs/lane-notes.md'
NUMBERS = 'rounds/NUMBERS.md'
PKG = 'package.json'
PREP, PATCH, LAND = 'scripts/prep-13327.py', 'scripts/patch-13327.py', 'scripts/land-13327.sh'

OLD_A = '  function fitWhenShown(el, fn) {\n    var timer = null, tries = 0;\n    var stop = function () { if (timer) { clearInterval(timer); timer = null; } };\n    var attempt = function () {\n      if (el.clientWidth <= 0) return false;\n      stop(); fn(); return true;\n    };\n    if (attempt()) return;\n    timer = setInterval(function () {\n      if (!el.isConnected) { stop(); return; }\n      if (attempt() || ++tries > 240) stop();\n    }, 250);\n  }'
NEW_A = '  /* Round 13327 (w15): the split found its box by reading clientWidth every 250 ms for up to a minute (240 tries), and a read\n     on a dirty page flushes the style: at 10,000 favourites the boot spent 534 ms in 9 forced flushes inside this function, a\n     quarter of its 2,200 ms of forced layout. A box arriving is a size change, so a ResizeObserver sees it with no read at all\n     and stops when the chip goes away. The cases the poll caught by accident do not change the box, so each gets one explicit\n     re-fit: a language change (the __relang list the rest of this file already uses) and a font that loads after first paint. */\n  function fitWhenShown(el, fn) {\n    var ro = null, timer = null, armed = false;\n    var stop = function () {\n      if (ro) { try { ro.disconnect(); } catch (e) {} ro = null; }\n      if (timer) { clearInterval(timer); timer = null; }\n    };\n    var run = function (w) {\n      /* a chip is fitted before it is appended, so "not connected yet" is a wait, not a decision: the observer is armed on a\n         detached element and fires when the row is built. A chip that never gets a box is dropped by the cap in watch().\n         The width comes from the observer\'s own entry when there is one: the whole point is not to read layout to find out\n         whether there is a box, and a read here costs a flush of whatever the boot has left dirty. */\n      if (!el.isConnected) return false;\n      if ((typeof w === "number" ? w : el.clientWidth) <= 0) return false;\n      stop(); fn();\n      /* the re-fit signals are armed only once the chip has been measured, because arming them earlier costs the very read\n         this fix removes: a chip with no box would be read again on fonts.ready to discover it still has no box, and the fit\n         that runs when the box does arrive already measures with whatever font is loaded by then */\n      if (!armed) {\n        armed = true;\n        (window.__relang = window.__relang || []).push(function () { setTimeout(again, 40); });\n        /* a font that is already loaded has nothing to tell this chip: attaching to a resolved fonts.ready fires at once and\n           re-fits a chip that was measured with the right font a moment ago, which is a read and a rewrite per chip for nothing */\n        if (document.fonts && document.fonts.status !== "loaded" && document.fonts.ready && document.fonts.ready.then) document.fonts.ready.then(function () { again(); });\n      }\n      return true;\n    };\n    var watch = function () {\n      if (ro || timer) return;\n      if (typeof ResizeObserver === "function") {\n        ro = new ResizeObserver(function (entries) {\n          var last = entries && entries.length ? entries[entries.length - 1] : null;\n          run(last && last.contentRect ? last.contentRect.width : undefined);\n        });\n        ro.observe(el);\n        setTimeout(stop, 60000);   // the poll\'s own minute, so an element that never gets a box does not hold an observer\n        return;\n      }\n      var tries = 0;\n      timer = setInterval(function () {\n        if (!el.isConnected || run() || ++tries > 240) { clearInterval(timer); timer = null; }\n      }, 250);\n    };\n    var again = function () { if (!run()) watch(); };\n    if (!run()) watch();\n  }'
OLD_B = '        fitWhenShown(b, function () {\n          if (!b.isConnected || b.classList.contains("rr-split")) return;\n          if (b.clientWidth <= 0 || b.scrollWidth <= b.clientWidth + 1) return;'
NEW_B = '        fitWhenShown(b, function () {\n          if (!b.isConnected) return;\n          /* a re-fit (a language change, or a font that arrived late) measures the whole name again, so the old split is undone\n             first - a fit that bails out on an existing split is a fit that never runs twice */\n          if (b.classList.contains("rr-split")) { b.classList.remove("rr-split"); b.textContent = name; }\n          if (b.clientWidth <= 0 || b.scrollWidth <= b.clientWidth + 1) return;\n'

subprocess.run(['git', 'fetch', '--quiet', 'origin', '+refs/heads/main:refs/remotes/origin/main'], cwd=cwd, check=True)
subprocess.run(['git', 'reset', '--hard', '--quiet', 'origin/main'], cwd=cwd, check=True)
base = run(['git', 'rev-parse', 'HEAD'])
print('prep: reset to origin/main at ' + base)

html = open(os.path.join(cwd, 'index.html'), encoding='utf-8').read()
if 'Round 13327' in html:
    print('prep: the tree already carries the round')
else:
    if html.count(OLD_A) != 1:
        raise SystemExit('prep: the fitWhenShown anchor is in index.html %d times, expected 1' % html.count(OLD_A))
    if html.count(OLD_B) != 1:
        raise SystemExit('prep: the call-site anchor is in index.html %d times, expected 1' % html.count(OLD_B))
    html = html.replace(OLD_A, NEW_A, 1).replace(OLD_B, NEW_B, 1)
    open(os.path.join(cwd, 'index.html'), 'w', encoding='utf-8', newline='\n').write(html)
    print('prep: a chip with no box is observed instead of polled')

base_pkg = json.loads(run(['git', 'show', 'HEAD:package.json']))
major, minor, _patch = (int(x) for x in re.findall(r'\d+', base_pkg['version'])[:3])
version = '%d.0.0' % (major + 1) if minor >= 9 else '%d.%d.0' % (major, minor + 1)
pkg_text = open(os.path.join(cwd, PKG), encoding='utf-8').read()
if '"version": "%s"' % version not in pkg_text:
    pkg_text = re.sub(r'("version":\s*")[^"]*(")', lambda m: m.group(1) + version + m.group(2), pkg_text, count=1)
    json.loads(pkg_text)
    open(os.path.join(cwd, PKG), 'w', encoding='utf-8', newline='\n').write(pkg_text)
key = lambda v: tuple(int(x) for x in re.findall(r'\d+', v)[:3])
if key(version) <= key(base_pkg['version']):
    raise SystemExit('prep: %s is not ahead of the base %s' % (version, base_pkg['version']))
if json.loads(open(os.path.join(cwd, PKG), encoding='utf-8').read())['version'] != version:
    raise SystemExit('prep: package.json does not read the version this prep wrote')
print('prep: package.json carries %s, one step above the base %s' % (version, base_pkg['version']))

ROW = '| 13327 | w15 | 2026-12-22 | Round 13327 (w15): a chip with no box is observed, not polled |'
led = open(os.path.join(cwd, NUMBERS), encoding='utf-8').read()
if '| 13327 |' not in led:
    open(os.path.join(cwd, NUMBERS), 'w', encoding='utf-8', newline='\n').write(led.rstrip('\n') + '\n' + ROW + '\n')
    print('prep: the ledger carries the round 13327 row')

note = open(os.path.join(cwd, NOTE), encoding='utf-8').read()
if '## Round 13327' not in note:
    note = note.rstrip('\n') + '\n' + open(os.path.join(cwd, '.w15-note-13327.md'), encoding='utf-8').read()
    open(os.path.join(cwd, NOTE), 'w', encoding='utf-8', newline='\n').write(note)
    print('prep: the lane note carries round 13327')
note = open(os.path.join(cwd, NOTE), encoding='utf-8').read()
if '## Round 13327' in note:
    idx = open(os.path.join(cwd, INDEX), encoding='utf-8').read()
    n = len([l for l in note.split('\n') if l.startswith('## ')])
    idx2 = re.sub(r'(\[w15\.md\]\(lane-notes/w15\.md\) \| )\d+( \|)', lambda m: m.group(1) + str(n) + m.group(2), idx)
    if idx2 != idx:
        open(os.path.join(cwd, INDEX), 'w', encoding='utf-8', newline='\n').write(idx2)
    print('prep: lane note row says %d sections' % n)

files = ['index.html', GUARD, NOTE, INDEX, NUMBERS, PKG, PREP, PATCH, LAND]
if not os.path.exists(os.path.join(cwd, GUARD)):
    raise SystemExit('prep: ' + GUARD + ' is not in the tree, so the round would land without its guard')
subprocess.run(['python3', 'scripts/mkpatch.py', PATCH, base] + [f for f in files if f != PATCH], cwd=cwd, check=True)
print('base ' + base)
print('files ' + ' '.join(files))
print('delete')
print('patch ' + PATCH)
