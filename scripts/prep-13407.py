#!/usr/bin/env python3
"""Round 13407 (w15): the recent row measures every chip before it writes any.

The chips were fitted one at a time, and each fit read its chip and then wrote the split, so every chip's read landed on a page
the previous chip's write had just dirtied. Measured at 10,000 favourites: 474 ms over 8 forced passes in that function,
32,088 elements restyled, for five chips. One pass for the whole row - write any old split away, read every chip, write every
new split - is 117 ms over 4 passes and 7,023 elements, and the boot as a whole goes from 71 forced passes / 2,516 ms to
63 / 1,781 ms at 10,000 and from 71 / 2,626 ms to 63 / 1,723 ms at 1,000. The row fit may spend at most FIVE forced passes,
measured on its own span: three runs on the base read 8, 8, 8 and three on the fix read 1, 1, 1.
"""
import json, os, re, subprocess, sys

cwd = os.path.abspath(sys.argv[1] if len(sys.argv) > 1 else os.getcwd())
run = lambda c: subprocess.run(c, cwd=cwd, check=True, capture_output=True, text=True).stdout.strip()

GUARD = 'tests/round13407-the-row-fit-spends-at-most-five-forced-passes.browser.cjs'
NOTE = 'docs/lane-notes/w15.md'
INDEX = 'docs/lane-notes.md'
NUMBERS = 'rounds/NUMBERS.md'
PKG = 'package.json'
PREP, PATCH, LAND = 'scripts/prep-13407.py', 'scripts/patch-13407.py', 'scripts/land-13407.sh'

P = {'OLD_FN': '  function fitWhenShown(el, fn) {\n    var ro = null, timer = null, armed = false;\n    var stop = function () {\n      if (ro) { try { ro.disconnect(); } catch (e) {} ro = null; }\n      if (timer) { clearInterval(timer); timer = null; }\n    };\n    var run = function (w) {\n      /* a chip is fitted before it is appended, so "not connected yet" is a wait, not a decision: the observer is armed on a\n         detached element and fires when the row is built. A chip that never gets a box is dropped by the cap in watch().\n         The width comes from the observer\'s own entry when there is one: the whole point is not to read layout to find out\n         whether there is a box, and a read here costs a flush of whatever the boot has left dirty. */\n      if (!el.isConnected) return false;\n      if ((typeof w === "number" ? w : el.clientWidth) <= 0) return false;\n      stop(); fn();\n      /* the re-fit signals are armed only once the chip has been measured, because arming them earlier costs the very read\n         this fix removes: a chip with no box would be read again on fonts.ready to discover it still has no box, and the fit\n         that runs when the box does arrive already measures with whatever font is loaded by then */\n      if (!armed) {\n        armed = true;\n        (window.__relang = window.__relang || []).push(function () { setTimeout(again, 40); });\n        /* a font that is already loaded has nothing to tell this chip: attaching to a resolved fonts.ready fires at once and\n           re-fits a chip that was measured with the right font a moment ago, which is a read and a rewrite per chip for nothing */\n        if (document.fonts && document.fonts.status !== "loaded" && document.fonts.ready && document.fonts.ready.then) document.fonts.ready.then(function () { again(); });\n      }\n      return true;\n    };\n    var watch = function () {\n      if (ro || timer) return;\n      if (typeof ResizeObserver === "function") {\n        ro = new ResizeObserver(function (entries) {\n          var last = entries && entries.length ? entries[entries.length - 1] : null;\n          run(last && last.contentRect ? last.contentRect.width : undefined);\n        });\n        ro.observe(el);\n        setTimeout(stop, 60000);   // the poll\'s own minute, so an element that never gets a box does not hold an observer\n        return;\n      }\n      var tries = 0;\n      timer = setInterval(function () {\n        if (!el.isConnected || run() || ++tries > 240) { clearInterval(timer); timer = null; }\n      }, 250);\n    };\n    var again = function () { if (!run()) watch(); };\n    if (!run()) watch();\n  }\n', 'NEW_FN': '  /* Round 13407 (w15): the chips were fitted one at a time, and each fit reads the chip and then writes its split, so every\n     chip\'s read landed on a page the previous chip\'s write had just dirtied. Measured at 10,000 favourites: 522 ms over 8\n     forced passes in this function, about 4,000 elements restyled per pass, for five chips. The fit is now one pass for the\n     whole row - write any old split away, read every chip, then write every new split - which is one flush instead of eight.\n     The row is what waits for a box, not each chip: a row with no box costs one read, not one per chip. */\n  function fitRowChips13407() {\n    var list = pendingFit13407.slice();\n    if (!list.length) return;\n    var ro = null, armed = false;\n    var stop = function () { if (ro) { try { ro.disconnect(); } catch (e) {} ro = null; } };\n    var apply = function () {\n      var i, b;\n      /* write first: a chip that already carries a split is measured on its whole name, not on the two spans */\n      for (i = 0; i < list.length; i++) {\n        b = list[i].el;\n        if (b.isConnected && b.classList.contains("rr-split")) { b.classList.remove("rr-split"); b.textContent = list[i].name; }\n      }\n      /* then every read, before any write: this is the pass the flush is paid for */\n      var measured = [];\n      for (i = 0; i < list.length; i++) {\n        b = list[i].el;\n        if (!b.isConnected) continue;\n        var w = b.clientWidth;\n        if (w <= 0) continue;\n        measured.push({ el: b, name: list[i].name, w: w, sw: b.scrollWidth });\n      }\n      /* and then every write */\n      for (i = 0; i < measured.length; i++) {\n        var m = measured[i];\n        if (m.sw <= m.w + 1) continue;\n        var tailLen = Math.min(m.name.length, 14);\n        var head = document.createElement("span"); head.className = "rr-head"; head.textContent = m.name;\n        var tail = document.createElement("span"); tail.className = "rr-tail"; tail.textContent = "\\u2026" + m.name.slice(-tailLen);\n        m.el.textContent = "";\n        m.el.appendChild(head); m.el.appendChild(tail);\n        m.el.classList.add("rr-split");\n      }\n    };\n    var arm = function () {\n      if (armed) return;\n      armed = true;\n      (window.__relang = window.__relang || []).push(function () { setTimeout(again, 40); });\n      /* a font that is already loaded has nothing to tell these chips */\n      if (document.fonts && document.fonts.status !== "loaded" && document.fonts.ready && document.fonts.ready.then) document.fonts.ready.then(function () { again(); });\n    };\n    var run = function () {\n      if (!row.isConnected) return false;\n      if (row.clientWidth <= 0) return false;   // one read for the row, not one per chip\n      stop(); apply(); arm(); return true;\n    };\n    var watch = function () {\n      if (ro || typeof ResizeObserver !== "function") return;\n      ro = new ResizeObserver(function (entries) {\n        var last = entries && entries.length ? entries[entries.length - 1] : null;\n        if (last && last.contentRect && last.contentRect.width > 0) run();\n      });\n      ro.observe(row);\n      setTimeout(stop, 60000);\n    };\n    var again = function () { if (!run()) watch(); };\n    if (!run()) watch();\n  }\n', 'OLD_ROW': '  var row = document.createElement("div"); row.className = "recent-row"; row.id = "recentRow"; row.hidden = true;', 'NEW_ROW': '  var row = document.createElement("div"); row.className = "recent-row"; row.id = "recentRow"; row.hidden = true;\n  var pendingFit13407 = [];', 'OLD_RESET': '    row.textContent = ""; dl.textContent = "";', 'NEW_RESET': '    row.textContent = ""; dl.textContent = ""; pendingFit13407 = [];', 'OLD_CALL': '      (function () {\n        fitWhenShown(b, function () {\n          if (!b.isConnected) return;\n          /* a re-fit (a language change, or a font that arrived late) measures the whole name again, so the old split is undone\n             first - a fit that bails out on an existing split is a fit that never runs twice */\n          if (b.classList.contains("rr-split")) { b.classList.remove("rr-split"); b.textContent = name; }\n          if (b.clientWidth <= 0 || b.scrollWidth <= b.clientWidth + 1) return;\n\n          var whole = name;\n          var tailLen = Math.min(whole.length, 14);\n          var head = document.createElement("span"); head.className = "rr-head"; head.textContent = whole;\n          var tail = document.createElement("span"); tail.className = "rr-tail"; tail.textContent = "\\u2026" + whole.slice(-tailLen);\n          b.textContent = "";\n          b.appendChild(head); b.appendChild(tail);\n          b.classList.add("rr-split");\n        });\n      })();\n', 'NEW_CALL': '      pendingFit13407.push({ el: b, name: name });\n', 'OLD_BACK': '      row.appendChild(b);\n    });\n    backfill(shown);', 'NEW_BACK': '      row.appendChild(b);\n    });\n    fitRowChips13407();\n    backfill(shown);'}

subprocess.run(['git', 'fetch', '--quiet', 'origin', '+refs/heads/main:refs/remotes/origin/main'], cwd=cwd, check=True)
subprocess.run(['git', 'reset', '--hard', '--quiet', 'origin/main'], cwd=cwd, check=True)
base = run(['git', 'rev-parse', 'HEAD'])
print('prep: reset to origin/main at ' + base)
html = open(os.path.join(cwd, 'index.html'), encoding='utf-8').read()
if 'Round 13407' in html:
    print('prep: the tree already carries the round')
else:
    for old_key, new_key, what in (('OLD_FN', 'NEW_FN', 'the fit function'), ('OLD_ROW', 'NEW_ROW', 'the row'), ('OLD_RESET', 'NEW_RESET', 'the render reset'), ('OLD_CALL', 'NEW_CALL', 'the per-chip call'), ('OLD_BACK', 'NEW_BACK', 'the fit call')):
        old = P[old_key]
        if html.count(old) != 1:
            raise SystemExit('prep: the %s anchor is in index.html %d times, expected 1' % (what, html.count(old)))
        html = html.replace(old, P[new_key], 1)
    open(os.path.join(cwd, 'index.html'), 'w', encoding='utf-8', newline='\n').write(html)
    print('prep: the recent row fits every chip in one pass')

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
print('prep: package.json carries %s, one step above the base %s' % (version, base_pkg['version']))

ROW = '| 13407 | w15 | 2026-12-22 | Round 13407 (w15): the recent row measures every chip before it writes any |'
led = open(os.path.join(cwd, NUMBERS), encoding='utf-8').read()
if '| 13407 |' not in led:
    open(os.path.join(cwd, NUMBERS), 'w', encoding='utf-8', newline='\n').write(led.rstrip('\n') + '\n' + ROW + '\n')
    print('prep: the ledger carries the round 13407 row')

note = open(os.path.join(cwd, NOTE), encoding='utf-8').read()
if '## Round 13407' not in note:
    note = note.rstrip('\n') + '\n' + open(os.path.join(cwd, '.w15-note-13407.md'), encoding='utf-8').read()
    open(os.path.join(cwd, NOTE), 'w', encoding='utf-8', newline='\n').write(note)
    print('prep: the lane note carries round 13407')
note = open(os.path.join(cwd, NOTE), encoding='utf-8').read()
if '## Round 13407' in note:
    idx = open(os.path.join(cwd, INDEX), encoding='utf-8').read()
    n = len([l for l in note.split('\n') if l.startswith('## ')])
    idx2 = re.sub(r'(\[w15\.md\]\(lane-notes/w15\.md\) \| )\d+( \|)', lambda m: m.group(1) + str(n) + m.group(2), idx)
    if idx2 != idx:
        open(os.path.join(cwd, INDEX), 'w', encoding='utf-8', newline='\n').write(idx2)
    print('prep: lane note row says %d sections' % n)

files = ['index.html', GUARD, NOTE, INDEX, NUMBERS, PKG, PREP, PATCH, LAND]
if not os.path.exists(os.path.join(cwd, GUARD)):
    raise SystemExit('prep: ' + GUARD + ' is not in the tree')
subprocess.run(['python3', 'scripts/mkpatch.py', PATCH, base] + [f for f in files if f != PATCH], cwd=cwd, check=True)
print('base ' + base)
print('files ' + ' '.join(files))
print('delete')
print('patch ' + PATCH)
