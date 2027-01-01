#!/usr/bin/env python3
"""Round 17511 (w13): the glass sliders are not repainted when nothing changed.

index.html's glass-slider script paints each slider's fill from its value, and it also repaints all seven from a 900 ms
interval - the interval is there because other features move a slider without an input event (per-video volume, night
volume, EQ flat, dim off). Every one of those writes went out whether or not the value had changed: measured on an idle
page, three seconds produced 21 to 28 writes and every single one wrote the value already in place, and each write
restyles the track that reads --sl-fill. It never stops while the tab is visible, so an idle page paid for it forever.

The write now happens only when it would change, which is the same rule round 12689 put on the root variables for the
same reason.

Proof, red first: tests/round17511-the-slider-fill-is-not-repainted-when-nothing-changed.browser.cjs fails on this tree
("an idle page does not rewrite the slider fills (21 writes in three seconds)") and passes with the change (0 writes),
and it also holds that the interval still catches a slider another feature moved with no event and that an input still
repaints at once.

Run as: python3 scripts/prep-17511.py [tree]
"""
import os
import subprocess
import sys

cwd = os.path.abspath(sys.argv[1] if len(sys.argv) > 1 else os.getcwd())
GUARD = 'tests/round17511-the-slider-fill-is-not-repainted-when-nothing-changed.browser.cjs'
PREP = 'scripts/prep-17511.py'
MARK = 'Round 17511 (w13)'
OLD = '    el.style.setProperty("--sl-fill", fill);\n'
NEW = '    /* Round 17511 (w13): this runs from a 900 ms interval as well as from input and change, so an untouched page\n       rewrote all seven slider fills forever: measured on an idle page, three seconds produced 21 to 28 writes and\n       every one of them wrote the value already in place, and each write restyles the track that reads it. The fill\n       is written only when it would change. */\n    if (el.style.getPropertyValue("--sl-fill") !== fill) el.style.setProperty("--sl-fill", fill);\n'
GUARD_TEXT = "// Round 17511 (w13): the glass sliders' fills were repainted by a 900 ms interval whether or not anything had changed.\n// Measured on an idle page, three seconds produced 28 writes and all 28 wrote the value already in place; each write\n// restyles the track that reads --sl-fill, and the interval never stops while the tab is visible. The fill is written\n// only when it would change now. This guard holds three things:\n//   1. an idle page writes no slider fill at all;\n//   2. the interval still catches a slider another feature moved without an input event, which is why it exists;\n//   3. a person moving a slider still sees the fill follow at once.\nconst assert = require('node:assert/strict');\nrequire('./round538-harness.cjs')(async ({ p, boot }) => {\n  await boot();\n  await p.waitForTimeout(4000);   // boot paints finish first: the interval is not the only writer at boot\n  await p.evaluate(() => {\n    window.__slFills = [];\n    const P = CSSStyleDeclaration.prototype, real = P.setProperty;\n    P.setProperty = function (name, value, prio) {\n      if (name === '--sl-fill') window.__slFills.push(String(value));\n      return real.call(this, name, value, prio);\n    };\n  });\n  await p.waitForTimeout(3000);\n  const idle = await p.evaluate(() => window.__slFills.length);\n  assert.equal(idle, 0, 'an idle page does not rewrite the slider fills (' + idle + ' writes in three seconds)');\n\n  // 2. the interval still catches a value another feature moved without an event\n  const followed = await p.evaluate(async () => {\n    const el = document.getElementById('vol');\n    const before = el.style.getPropertyValue('--sl-fill');\n    el.value = String(Number(el.min) + (Number(el.max) - Number(el.min)) / 2);\n    await new Promise((r) => setTimeout(r, 1600));\n    return { before: before, after: el.style.getPropertyValue('--sl-fill') };\n  });\n  assert.notEqual(followed.after, followed.before, 'the interval still repaints a slider another feature moved (' + JSON.stringify(followed) + ')');\n\n  // 3. a person moving a slider sees the fill follow at once\n  const moved = await p.evaluate(() => {\n    const el = document.getElementById('dimRange');\n    const before = el.style.getPropertyValue('--sl-fill');\n    el.value = String(Number(el.min) + (Number(el.max) - Number(el.min)) / 4);\n    el.dispatchEvent(new Event('input', { bubbles: true }));\n    return { before: before, after: el.style.getPropertyValue('--sl-fill') };\n  });\n  assert.notEqual(moved.after, moved.before, 'moving a slider repaints its fill at once (' + JSON.stringify(moved) + ')');\n  assert.match(moved.after, /%/, 'and the fill it paints is a percentage gradient (' + moved.after + ')');\n\n  console.log('PASS an idle page writes no slider fill (' + idle + ' writes in three seconds), the interval still catches a moved slider, and an input repaints at once');\n});\n"


def run(c):
    return subprocess.run(c, cwd=cwd, check=True, capture_output=True, text=True).stdout.strip()


# Already applied in this worktree: the change lives in a tracked file, so a second run would reset it away and apply it
# again. Saying so is cheaper and keeps the prep's answer honest.
html_path = os.path.join(cwd, 'index.html')
if MARK in open(html_path, encoding='utf-8', errors='surrogateescape').read():
    print('round 17511: already applied')
    sys.exit(0)

# base check: the round must not already be on main
# The base has to move before anything is written, and a reset that cannot run leaves the tree on the OLD tip - the guard
# then runs against stale code while everything looks green (w9's silent-stale-tip hazard). tests/fixtures carries files
# that are chmod a-w, which makes `git reset --hard` exit 128 with "unable to unlink ...: Permission denied", so the tree
# is made writable first, the reset's status is fatal, and the tip is read back rather than assumed.
subprocess.run(['git', 'fetch', '--quiet', 'origin', '+refs/heads/main:refs/remotes/origin/main'], cwd=cwd, check=True)
subprocess.run(['chmod', '-R', 'u+w', 'tests/fixtures'], cwd=cwd)
reset = subprocess.run(['git', 'reset', '--hard', '--quiet', 'origin/main'], cwd=cwd, capture_output=True, text=True)
if reset.returncode != 0:
    print('round 17511: the tree could not be reset to origin/main (exit %d): %s - refusing to run on a stale tip'
          % (reset.returncode, ((reset.stderr or '') + (reset.stdout or '')).strip()[-300:]))
    sys.exit(5)
head = run(['git', 'rev-parse', 'HEAD'])
main_tip = run(['git', 'rev-parse', 'origin/main'])
if head != main_tip:
    print('round 17511: HEAD is %s and origin/main is %s after the reset - refusing to run on a stale tip' % (head, main_tip))
    sys.exit(5)
# fleet trap (main, 07:51): an untracked app-<hash>.js left by an earlier attempt makes the gate refuse the tree with
# "carries X in its content but Y in its name", and a reset does not remove it.
subprocess.run(['git', 'clean', '-fdq', 'app-*.js'], cwd=cwd, check=True)
subprocess.run(['sh', 'scripts/keep-base-bundle.sh', 'origin/main'], cwd=cwd, check=True)

html = open(html_path, encoding='utf-8', errors='surrogateescape').read()
if MARK in html:
    print('round 17511: already applied')
    sys.exit(0)
if html.count(OLD) != 1:
    print('round 17511: the slider fill write appears %d times, expected 1 - re-read it' % html.count(OLD))
    sys.exit(5)

open(html_path, 'w', encoding='utf-8', errors='surrogateescape', newline='\n').write(html.replace(OLD, NEW))
with open(os.path.join(cwd, GUARD), 'w', encoding='utf-8', newline='\n') as fh:
    fh.write(GUARD_TEXT)
run(['node', '--check', GUARD])

patch = 'scripts/patch-module-17511.py'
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
    print('round 17511: the patch names but does not carry: ' + ', '.join(missing))
    sys.exit(5)
print('round 17511: applied - index.html and ' + GUARD + ', patch ' + patch)
