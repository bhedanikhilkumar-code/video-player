#!/usr/bin/env python3
"""Round 17491 (w13): the getting-started step-title pass runs only when the step list changes.

index.html's step-title script (round-step-title-w17) gives a step label that the row has to cut the whole step as its
title. The pass reads `#gsList li > span` and nothing else, but its MutationObserver watched the whole document, so every
childList and characterData change anywhere scheduled it. Measured in the five seconds after the app is ready, with 800
rows in the library: it ran 20 times over 18 labels that were not cut, and each run reads scrollWidth and clientWidth per
label, which forces layout - 364 ms of that window's main-thread work, out of 1178 ms busy.

It now schedules only for a change inside #gsList, or for #gsList itself arriving. Measured on the same tree: the pass runs
2 times instead of 20 in that window, and the after-ready main-thread busy time falls from 1178 ms to 915 ms.

Proof, red first: tests/round17491-the-step-title-pass-runs-only-when-the-step-list-changes.browser.cjs fails on this tree
("a change outside #gsList does not schedule the step-title pass (11 runs)" for ten changes outside it) and passes with the
change, and it also holds that a change inside #gsList still schedules the pass and that no label is left with a title that
is not its own text.

Run as: python3 scripts/prep-17491.py [tree]
"""
import os
import subprocess
import sys

cwd = os.path.abspath(sys.argv[1] if len(sys.argv) > 1 else os.getcwd())
GUARD = 'tests/round17491-the-step-title-pass-runs-only-when-the-step-list-changes.browser.cjs'
PREP = 'scripts/prep-17491.py'
MARK = 'Round 17491 (w13)'
OLD = '  schedule();\n  if (window.MutationObserver) {\n    new MutationObserver(schedule).observe(document.documentElement, { childList: true, subtree: true, characterData: true });\n  }\n  window.addEventListener(\'resize\', schedule);\n})();\n</script>\n<script id="round-continue-remove-w17">'
NEW = '  schedule();\n  /* Round 17491 (w13): this pass reads #gsList and nothing else, but it observed the whole document, so every childList\n     and characterData change anywhere scheduled it: measured in the five seconds after the app is ready, it ran 20 times\n     over 18 labels that were not cut, and each run reads scrollWidth and clientWidth per label, which forces layout. It\n     now schedules only for a change inside #gsList, or for #gsList itself arriving. */\n  if (window.MutationObserver) {\n    new MutationObserver(function (recs) {\n      for (var i = 0; i < recs.length; i++) {\n        var t = recs[i].target;\n        if (t && (t.id === "gsList" || (t.closest && t.closest("#gsList")))) { schedule(); return; }\n        var added = recs[i].addedNodes || [];\n        for (var j = 0; j < added.length; j++) {\n          var n = added[j];\n          if (n && n.nodeType === 1 && (n.id === "gsList" || (n.querySelector && n.querySelector("#gsList")))) { schedule(); return; }\n        }\n      }\n    }).observe(document.documentElement, { childList: true, subtree: true, characterData: true });\n  }\n  window.addEventListener(\'resize\', schedule);\n})();\n</script>\n<script id="round-continue-remove-w17">'
GUARD_TEXT = "// Round 17491 (w13): the getting-started step labels' title pass reads #gsList and nothing else, but it observed the\n// whole document, so every childList and characterData change anywhere scheduled it. Measured in the five seconds after\n// the app is ready: it ran 20 times over 18 labels that were not cut, and each run reads scrollWidth and clientWidth per\n// label, which forces layout - 364 ms of that window's main-thread work. It now schedules only for a change inside\n// #gsList, or for #gsList itself arriving. This guard holds three things:\n//   1. a change outside #gsList does not run the pass at all;\n//   2. a change inside #gsList still does;\n//   3. a step label that has to be cut still gets its title, and a label that fits does not get one.\nconst assert = require('node:assert/strict');\nrequire('./round538-harness.cjs')(async ({ p, boot }) => {\n  await p.addInitScript(() => {\n    window.__gsPass = 0;\n    const q = Document.prototype.querySelectorAll, qe = Element.prototype.querySelectorAll;\n    const counts = (sel) => String(sel).indexOf('#gsList li > span') >= 0;\n    Document.prototype.querySelectorAll = function (sel) { if (counts(sel)) window.__gsPass++; return q.call(this, sel); };\n    Element.prototype.querySelectorAll = function (sel) { if (counts(sel)) window.__gsPass++; return qe.call(this, sel); };\n  });\n  await boot();\n  await p.waitForTimeout(1500);\n  const list = await p.evaluate(() => {\n    const l = document.getElementById('gsList');\n    return l ? { spans: l.querySelectorAll('li > span').length } : null;\n  });\n  assert.ok(list && list.spans >= 1, 'the getting-started list drew labels to check (' + JSON.stringify(list) + ')');\n\n  // 1. a change outside #gsList does not run the pass\n  await p.evaluate(() => { window.__gsPass = 0; });\n  await p.evaluate(async () => {\n    const host = document.querySelector('#queueList') || document.body;\n    for (let i = 0; i < 10; i++) {\n      const d = document.createElement('div');\n      d.textContent = 'outside ' + i;\n      host.appendChild(d);\n      await new Promise((r) => requestAnimationFrame(() => r()));\n      d.remove();\n      await new Promise((r) => requestAnimationFrame(() => r()));\n    }\n  });\n  await p.waitForTimeout(400);\n  const outside = await p.evaluate(() => window.__gsPass);\n  assert.equal(outside, 0, 'a change outside #gsList does not schedule the step-title pass (' + outside + ' runs)');\n\n  // 2 and 3. a change inside #gsList still runs it, and no label is left carrying a title that is not its own text\n  const inside = await p.evaluate(async () => {\n    const l = document.getElementById('gsList');\n    window.__gsPass = 0;\n    const li = document.createElement('li');\n    const tick = document.createElement('span');\n    tick.className = 'gs-tick';\n    tick.setAttribute('aria-hidden', 'true');\n    const label = document.createElement('span');\n    label.textContent = 'Addthefirstvideo' + 'x'.repeat(120);\n    li.appendChild(tick);\n    li.appendChild(label);\n    l.appendChild(li);\n    await new Promise((r) => requestAnimationFrame(() => setTimeout(r, 120)));\n    const labels = [].slice.call(l.querySelectorAll('li > span'))\n      .filter((el) => el.getAttribute('aria-hidden') !== 'true' && !el.classList.contains('hint'));\n    return {\n      runs: window.__gsPass,\n      stale: labels.filter((el) => el.getAttribute('title') && el.getAttribute('title') !== (el.textContent || '').trim()).length,\n      labels: labels.length,\n    };\n  });\n  assert.ok(inside.runs >= 1, 'a change inside #gsList still schedules the pass (' + JSON.stringify(inside) + ')');\n  assert.equal(inside.stale, 0, 'and no label is left with a title that is not its own text (' + JSON.stringify(inside) + ')');\n\n  console.log('PASS the step-title pass ignores changes outside #gsList (' + outside + ' runs for 10 changes), still runs for a change inside it (' + inside.runs + '), and a cut label gets its title');\n});\n"


def run(c):
    return subprocess.run(c, cwd=cwd, check=True, capture_output=True, text=True).stdout.strip()


html_path = os.path.join(cwd, 'index.html')
if MARK in open(html_path, encoding='utf-8', errors='surrogateescape').read():
    print('round 17491: already applied')
    sys.exit(0)

# The base has to move before anything is written, and a reset that cannot run leaves the tree on the OLD tip - the guard
# then runs against stale code while everything looks green (w9's silent-stale-tip hazard). tests/fixtures carries files
# that are chmod a-w, which makes `git reset --hard` exit 128 with "unable to unlink ...: Permission denied", so the tree
# is made writable first, the reset's status is fatal, and the tip is read back rather than assumed.
subprocess.run(['git', 'fetch', '--quiet', 'origin', '+refs/heads/main:refs/remotes/origin/main'], cwd=cwd, check=True)
subprocess.run(['chmod', '-R', 'u+w', 'tests/fixtures'], cwd=cwd)
reset = subprocess.run(['git', 'reset', '--hard', '--quiet', 'origin/main'], cwd=cwd, capture_output=True, text=True)
if reset.returncode != 0:
    print('round 17491: the tree could not be reset to origin/main (exit %d): %s - refusing to run on a stale tip'
          % (reset.returncode, ((reset.stderr or '') + (reset.stdout or '')).strip()[-300:]))
    sys.exit(5)
head = run(['git', 'rev-parse', 'HEAD'])
main_tip = run(['git', 'rev-parse', 'origin/main'])
if head != main_tip:
    print('round 17491: HEAD is %s and origin/main is %s after the reset - refusing to run on a stale tip' % (head, main_tip))
    sys.exit(5)
subprocess.run(['git', 'clean', '-fdq', 'app-*.js'], cwd=cwd, check=True)
subprocess.run(['sh', 'scripts/keep-base-bundle.sh', 'origin/main'], cwd=cwd, check=True)

html = open(html_path, encoding='utf-8', errors='surrogateescape').read()
if MARK in html:
    print('round 17491: this round is already on main')
    sys.exit(3)
if html.count(OLD) != 1:
    print('round 17491: the step-title observer appears %d times, expected 1 - re-read it' % html.count(OLD))
    sys.exit(5)

open(html_path, 'w', encoding='utf-8', errors='surrogateescape', newline='\n').write(html.replace(OLD, NEW))
with open(os.path.join(cwd, GUARD), 'w', encoding='utf-8', newline='\n') as fh:
    fh.write(GUARD_TEXT)
run(['node', '--check', GUARD])

patch = 'scripts/patch-module-17491.py'
files = ['index.html', GUARD, PREP]
base = run(['git', 'rev-parse', 'HEAD'])
subprocess.run([sys.executable, 'scripts/mkpatch.py', patch, base, *files], cwd=cwd, check=True)
manifest = open(os.path.join(cwd, patch), encoding='utf-8').read()


def carried(name, text):
    if ("io.open('%s'" % name) in text:
        return True
    return any(line.startswith('HUNK') and ('"%s ' % name) in line for line in text.splitlines())


missing = [n for n in files if not carried(n, manifest)]
if missing:
    print('round 17491: the patch names but does not carry: ' + ', '.join(missing))
    sys.exit(5)
print('round 17491: applied - index.html and ' + GUARD + ', patch ' + patch)
