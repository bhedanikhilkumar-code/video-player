#!/usr/bin/env python3
"""Round 17486 (w13): the feature nav's clearance is not rewritten when it has not moved.

index.html's nav script measures the nav and writes its clearance to a root variable, and it does that from three places:
once directly, again from the ResizeObserver's first fire, and again on every resize. Every write went out whether or not
the value had changed. Measured at boot: 82px written twice (the second a no-op) and 84px once, and a resize that left the
nav the same size wrote 84px again. A root variable is inherited, so each of those writes restyles the whole page.

The write now happens only when it would change, the same rule round 12689 put on the root variables and round 17481 put
on the slider fills.

Proof, red first: tests/round17486-the-nav-clearance-is-not-rewritten-when-it-has-not-moved.browser.cjs fails on this tree
("boot does not write the clearance back with the value it already has ([{value:82px, was:82px, noop:true}])") and passes
with the change (2 writes, 0 no-ops, and a resize writes nothing), and it also holds that the clearance still equals the
nav's height plus its top plus the gap.

Run as: python3 scripts/prep-17486.py [tree]
"""
import os
import subprocess
import sys

cwd = os.path.abspath(sys.argv[1] if len(sys.argv) > 1 else os.getcwd())
GUARD = 'tests/round17486-the-nav-clearance-is-not-rewritten-when-it-has-not-moved.browser.cjs'
PREP = 'scripts/prep-17486.py'
MARK = 'Round 17486 (w13)'
OLD = '    document.documentElement.style.setProperty("--nav-clearance", (nav.offsetHeight + top + 16) + "px");\n'
NEW = '    /* Round 17486 (w13): this runs once directly, again from the ResizeObserver\'s first fire and again on every\n       resize, and it wrote the clearance whether or not it had changed - measured at boot, 82px written twice\n       (the second a no-op) and 84px once, and a resize with nothing moved wrote 84px again. A root variable is\n       inherited, so every one of those writes restyles the whole page. It is written only when it would change. */\n    var clear17486 = (nav.offsetHeight + top + 16) + "px", st17486 = document.documentElement.style;\n    if (st17486.getPropertyValue("--nav-clearance") !== clear17486) st17486.setProperty("--nav-clearance", clear17486);\n'
GUARD_TEXT = "// Round 17486 (w13): the feature nav's clearance is a root variable, and it was written whether or not it had changed.\n// Measured at boot: 82px written twice (the second a no-op) and 84px once, and a resize with nothing moved wrote 84px\n// again. A root variable is inherited, so every one of those writes restyles the whole page. It is written only when it\n// would change now. This guard holds three things:\n//   1. boot writes the clearance only when the value changes, so no write puts a value back in place;\n//   2. a resize that leaves the nav the same size writes nothing at all;\n//   3. the clearance still measures the nav - it equals the nav's height plus its top plus the gap.\nconst assert = require('node:assert/strict');\nrequire('./round538-harness.cjs')(async ({ p, boot }) => {\n  await p.addInitScript(() => {\n    window.__navWrites = [];\n    const P = CSSStyleDeclaration.prototype, real = P.setProperty;\n    P.setProperty = function (name, value, prio) {\n      if (name === '--nav-clearance') {\n        let was = null;\n        try { was = this.getPropertyValue(name); } catch (e) {}\n        window.__navWrites.push({ value: String(value), was: String(was), noop: String(was) === String(value) });\n      }\n      return real.call(this, name, value, prio);\n    };\n  });\n  await boot();\n  await p.waitForTimeout(1500);\n\n  const boot1 = await p.evaluate(() => window.__navWrites.slice());\n  const noops1 = boot1.filter((w) => w.noop);\n  assert.equal(noops1.length, 0, 'boot does not write the clearance back with the value it already has (' + JSON.stringify(noops1) + ')');\n  assert.ok(boot1.length >= 1, 'and it does write it (' + JSON.stringify(boot1) + ')');\n\n  // 2. a resize that leaves the nav the same size writes nothing\n  const before = await p.evaluate(() => window.__navWrites.length);\n  await p.setViewportSize({ width: 700, height: 900 });\n  await p.waitForTimeout(900);\n  const resized = await p.evaluate(() => window.__navWrites.slice());\n  const added = resized.slice(before);\n  assert.equal(added.length, 0, 'a resize with nothing moved writes no clearance at all (' + JSON.stringify(added) + ')');\n\n  // 3. the clearance still measures the nav\n  const measured = await p.evaluate(() => {\n    const nav = document.querySelector('.feat-nav');\n    const top = parseFloat(getComputedStyle(nav).top) || 8;\n    const want = (nav.offsetHeight + top + 16) + 'px';\n    return { want: want, got: getComputedStyle(document.documentElement).getPropertyValue('--nav-clearance').trim() };\n  });\n  assert.equal(measured.got, measured.want, 'the clearance is still the nav\\'s height plus its top plus the gap (' + JSON.stringify(measured) + ')');\n  console.log('PASS boot writes the clearance only on a change (' + boot1.length + ' writes, 0 no-ops), a resize with nothing moved writes none, and it still measures the nav (' + measured.got + ')');\n});\n"


def run(c):
    return subprocess.run(c, cwd=cwd, check=True, capture_output=True, text=True).stdout.strip()


# Already applied in this worktree: the change lives in a tracked file, so a second run would reset it away and apply it
# again. Saying so is cheaper and keeps the prep's answer honest.
html_path = os.path.join(cwd, 'index.html')
if MARK in open(html_path, encoding='utf-8', errors='surrogateescape').read():
    print('round 17486: already applied')
    sys.exit(0)

# The base has to move before anything is written, and a reset that cannot run leaves the tree on the OLD tip - the guard
# then runs against stale code while everything looks green (w9's silent-stale-tip hazard). tests/fixtures carries files
# that are chmod a-w, which makes `git reset --hard` exit 128 with "unable to unlink ...: Permission denied", so the tree
# is made writable first, the reset's status is fatal, and the tip is read back rather than assumed.
subprocess.run(['git', 'fetch', '--quiet', 'origin', '+refs/heads/main:refs/remotes/origin/main'], cwd=cwd, check=True)
subprocess.run(['chmod', '-R', 'u+w', 'tests/fixtures'], cwd=cwd)
reset = subprocess.run(['git', 'reset', '--hard', '--quiet', 'origin/main'], cwd=cwd, capture_output=True, text=True)
if reset.returncode != 0:
    print('round 17486: the tree could not be reset to origin/main (exit %d): %s - refusing to run on a stale tip'
          % (reset.returncode, ((reset.stderr or '') + (reset.stdout or '')).strip()[-300:]))
    sys.exit(5)
head = run(['git', 'rev-parse', 'HEAD'])
main_tip = run(['git', 'rev-parse', 'origin/main'])
if head != main_tip:
    print('round 17486: HEAD is %s and origin/main is %s after the reset - refusing to run on a stale tip' % (head, main_tip))
    sys.exit(5)
subprocess.run(['git', 'clean', '-fdq', 'app-*.js'], cwd=cwd, check=True)
subprocess.run(['sh', 'scripts/keep-base-bundle.sh', 'origin/main'], cwd=cwd, check=True)

html = open(html_path, encoding='utf-8', errors='surrogateescape').read()
if MARK in html:
    print('round 17486: this round is already on main')
    sys.exit(3)
if html.count(OLD) != 1:
    print('round 17486: the nav clearance write appears %d times, expected 1 - re-read it' % html.count(OLD))
    sys.exit(5)

open(html_path, 'w', encoding='utf-8', errors='surrogateescape', newline='\n').write(html.replace(OLD, NEW))
with open(os.path.join(cwd, GUARD), 'w', encoding='utf-8', newline='\n') as fh:
    fh.write(GUARD_TEXT)
run(['node', '--check', GUARD])

patch = 'scripts/patch-module-17486.py'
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
    print('round 17486: the patch names but does not carry: ' + ', '.join(missing))
    sys.exit(5)
print('round 17486: applied - index.html and ' + GUARD + ', patch ' + patch)
