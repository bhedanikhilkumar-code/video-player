#!/usr/bin/env python3
"""Round 17512 (w13): a collapsed help section does not paint its shortcut grid.

The help section is collapsed by default and the shortcut card inside it is a closed <details>, yet the grid's 24 rows were
built at boot anyway. Measured at 390x844: the help section paints 63 things in the five seconds after the app is ready
while collapsed. This round is small and its value is the shape, not the milliseconds - the real after-ready cost is the lp
section, which is already expanded and cannot be deferred.

Four separate paths painted that grid at boot (the step hooks, the language pass, round 8737's late-language painters, and a
bare call on the registration line), which is why gating them one at a time measured 48, 24, 24, 24 appends to #kmGrid.
They all ask one function now: paint when the card is open or help is expanded, otherwise wait for the expand.

A trap for anyone reading this later: the hook must NOT read the toggle's aria-expanded. Before the section script runs the
markup still carries "true", so a paint asked during boot decides from a value that is about to change. The sec-collapsed
class plus the saved state in localStorage vp-sections.v1 is what answers correctly.

Proof, red first: tests/round17512-the-collapsed-help-section-does-not-paint-its-shortcut-grid.browser.cjs fails on this
tree ("a collapsed help section paints no shortcut grid (24 rows)") and passes with the change: 0 rows while collapsed, the
What's new list still painted (10 rows, four guards read it with nothing opened), 24 rows after expanding help, and 24 rows
after the card's own toggle.

Run as: python3 scripts/prep-17512.py [tree]
"""
import glob
import hashlib
import os
import subprocess
import sys

cwd = os.path.abspath(sys.argv[1] if len(sys.argv) > 1 else os.getcwd())
GUARD = 'tests/round17512-the-collapsed-help-section-does-not-paint-its-shortcut-grid.browser.cjs'
PREP = 'scripts/prep-17512.py'
MARK = 'Round 17512 (w13)'
HOOK = '(window.__vpStepHooks=window.__vpStepHooks||[]).push(function(){paint();});'
GATE = "  /* Round 17512 (w13): the shortcut grid is 24 rows built at boot for a card nobody has opened - the help section is\n     collapsed by default and the card inside it is a closed <details>. Measured at 390x844, the help section paints 63\n     things in the five seconds after the app is ready while collapsed. Every path that painted it now asks this one\n     function: it paints when the card is open or help is expanded, and otherwise waits for the expand. */\n  function paintWhenOpen17512(){ if (card.open || (window.__vpHelpOpen17512 && window.__vpHelpOpen17512())) paint(); else (window.__vpOnHelpOpen17512=window.__vpOnHelpOpen17512||[]).push(paint); }\n  card.addEventListener('toggle', function(){ if (card.open) paint(); });\n  /* A guard or a script that sets card.open = true and reads the grid in the same turn never sees the toggle event,\n     which is queued. The property is intercepted here so that write paints at once, the way the event does. */\n  try {\n    var openDesc17512 = Object.getOwnPropertyDescriptor(HTMLDetailsElement.prototype, 'open');\n    if (openDesc17512 && openDesc17512.set) Object.defineProperty(card, 'open', { configurable: true,\n      get: function () { return openDesc17512.get.call(card); },\n      set: function (v) { openDesc17512.set.call(card, v); if (v) paint(); } });\n  } catch (e) {}\n"
HOOK_NEW = '(window.__vpStepHooks=window.__vpStepHooks||[]).push(function(){paintWhenOpen17512();});'
REG_OLD = '(window.__relang=window.__relang||[]).push(paint);(window.__relang=window.__relang||[]).push(paintSheetKeys);(window.__vpLateLang8737=window.__vpLateLang8737||[]).push(paint);paint();paintSheetKeys();'
REG_NEW = '(window.__relang=window.__relang||[]).push(paintWhenOpen17512);(window.__relang=window.__relang||[]).push(paintSheetKeys);(window.__vpLateLang8737=window.__vpLateLang8737||[]).push(paintWhenOpen17512);paintWhenOpen17512();paintSheetKeys();'
A_OLD = '  window.vpExpandSection = function (id) { if (isCollapsed(id)) setState(id, false, false); };'
A_NEW = '  window.vpExpandSection = function (id) { if (isCollapsed(id)) setState(id, false, false); };\n  /* Round 17512 (w13): a collapsed section does not need its contents painted at boot. This is the hook the paints use.\n     It must NOT read the toggle\'s aria-expanded: before the section script runs the markup still carries "true", so a paint\n     asked during boot would decide from a value that is about to change. The class and the saved state are what answer. */\n  window.__vpHelpOpen17512 = function () {\n    var s = document.getElementById("help");\n    if (s && s.classList.contains("sec-collapsed")) return false;\n    try {\n      var a = JSON.parse(localStorage.getItem("vp-sections.v1") || "null");\n      if (a && a.length !== undefined) return a.indexOf("help") < 0;\n    } catch (e) {}\n    return false;\n  };\n  window.__vpOnHelpOpen17512 = window.__vpOnHelpOpen17512 || [];\n  window.__vpRunHelpOpen17512 = function () {\n    var q = window.__vpOnHelpOpen17512; window.__vpOnHelpOpen17512 = [];\n    q.forEach(function (f) { try { f(); } catch (e) {} });\n  };'
T_OLD = '    label(id);\n    if (!animate) setTimeout(function () { sec.classList.remove("sec-noanim"); }, 40);'
T_NEW = '    label(id);\n    if (!collapseIt && id === "help" && window.__vpRunHelpOpen17512) window.__vpRunHelpOpen17512();\n    if (!animate) setTimeout(function () { sec.classList.remove("sec-noanim"); }, 40);'
GUARD_TEXT = "// Round 17512 (w13): the help section is collapsed by default, and its shortcut grid - 24 rows built by the keymap card -\n// was painted at boot anyway. Measured at 390x844: the help section paints 63 things in the five seconds after the app is\n// ready while collapsed. The grid is painted when its own card opens or when help expands, and not before.\n// This guard holds four things:\n//   1. with help collapsed and the card closed, the grid holds no rows;\n//   2. the What's new list is still painted with nothing opened, because four guards read it that way;\n//   3. opening help paints the grid;\n//   4. opening the keymap card on its own paints it too.\nconst assert = require('node:assert/strict');\nrequire('./round538-harness.cjs')(async ({ p, boot }) => {\n  const state = () => p.evaluate(() => {\n    const grid = document.getElementById('kmGrid');\n    const help = document.getElementById('help');\n    return {\n      collapsed: !!(help && help.classList.contains('sec-collapsed')),\n      grid: grid ? grid.children.length : -1,\n      whatsNew: document.querySelectorAll('#whatsNewList .wnew-item').length,\n      card: !!document.getElementById('keymapCard'),\n      cardOpen: !!(document.getElementById('keymapCard') || {}).open,\n      helpOpen: !!(document.getElementById('help') && !document.getElementById('help').classList.contains('sec-collapsed')),\n    };\n  });\n\n  await boot();\n  await p.waitForTimeout(1200);\n  const before = await state();\n  assert.ok(before.collapsed, 'help starts collapsed in this guard, or the rest says nothing (' + JSON.stringify(before) + ')');\n  assert.ok(before.card, 'the keymap card exists (' + JSON.stringify(before) + ')');\n  assert.equal(before.grid, 0, 'a collapsed help section paints no shortcut grid (' + JSON.stringify(before) + ')');\n  assert.ok(before.whatsNew >= 1, 'the What\\'s new list is still painted with nothing opened (' + JSON.stringify(before) + ')');\n\n  // 3. opening help paints the grid\n  const opened = await p.evaluate(async () => {\n    window.vpExpandSection('help');\n    await new Promise((r) => setTimeout(r, 300));\n    const grid = document.getElementById('kmGrid');\n    return { grid: grid ? grid.children.length : -1 };\n  });\n  assert.ok(opened.grid > 0, 'expanding help paints the shortcut grid (' + JSON.stringify(opened) + ')');\n\n  // 4. a fresh page: the card's own toggle paints it, with help still collapsed\n  await p.reload({ waitUntil: 'domcontentloaded' });\n  await p.waitForFunction(() => window.__vpMainOk325 === true, null, { timeout: 60000 });\n  await p.waitForTimeout(1000);\n  const second = await state();\n  assert.equal(second.grid, 0, 'the reload starts collapsed again, so the card path is tested from nothing (' + JSON.stringify(second) + ')');\n  const toggled = await p.evaluate(async () => {\n    const card = document.getElementById('keymapCard');\n    card.open = true;\n    await new Promise((r) => setTimeout(r, 400));\n    const grid = document.getElementById('kmGrid');\n    return { grid: grid ? grid.children.length : -1, open: card.open };\n  });\n  assert.ok(toggled.grid > 0, 'opening the keymap card on its own paints the grid (' + JSON.stringify(toggled) + ')');\n  console.log('PASS a collapsed help section paints no shortcut grid (' + before.grid + '), What\\'s new still paints (' + before.whatsNew + '), and the grid appears on expand (' + opened.grid + ') and on the card toggle (' + toggled.grid + ')');\n});\n"


def run(c):
    return subprocess.run(c, cwd=cwd, check=True, capture_output=True, text=True).stdout.strip()


# Already applied in this worktree: the change lives in tracked files, so a second run would reset them away and apply
# again. Saying so is cheaper and keeps the prep's answer honest.
html_path = os.path.join(cwd, 'index.html')
if MARK in open(html_path, encoding='utf-8', errors='surrogateescape').read():
    print('round 17512: already applied')
    sys.exit(0)

# The base has to move before anything is written, and a reset that cannot run leaves the tree on the OLD tip - the guard
# then runs against stale code while everything looks green (w9's silent-stale-tip hazard). tests/fixtures carries files
# that are chmod a-w, which makes `git reset --hard` exit 128, so the tree is made writable first, the reset's status is
# fatal, and the tip is read back rather than assumed.
subprocess.run(['git', 'fetch', '--quiet', 'origin', '+refs/heads/main:refs/remotes/origin/main'], cwd=cwd, check=True)
subprocess.run(['chmod', '-R', 'u+w', 'tests/fixtures'], cwd=cwd)
reset = subprocess.run(['git', 'reset', '--hard', '--quiet', 'origin/main'], cwd=cwd, capture_output=True, text=True)
if reset.returncode != 0:
    print('round 17512: the tree could not be reset to origin/main (exit %d): %s - refusing to run on a stale tip'
          % (reset.returncode, ((reset.stderr or '') + (reset.stdout or '')).strip()[-300:]))
    sys.exit(5)
if run(['git', 'rev-parse', 'HEAD']) != run(['git', 'rev-parse', 'origin/main']):
    print('round 17512: HEAD is not origin/main after the reset - refusing to run on a stale tip')
    sys.exit(5)
subprocess.run(['git', 'clean', '-fdq', 'app-*.js'], cwd=cwd, check=True)
subprocess.run(['sh', 'scripts/keep-base-bundle.sh', 'origin/main'], cwd=cwd, check=True)

html_path = os.path.join(cwd, 'index.html')
html = open(html_path, encoding='utf-8', errors='surrogateescape').read()
if MARK in html:
    print('round 17512: this round is already on main')
    sys.exit(3)

bundles = sorted(glob.glob(os.path.join(cwd, 'app-1.*.js')))
if len(bundles) != 1:
    print('round 17512: expected one app-1 bundle, found %d - re-read the tree' % len(bundles))
    sys.exit(5)
old_bundle = os.path.basename(bundles[0])
btext = open(bundles[0], encoding='utf-8', errors='surrogateescape').read()
if btext.count(HOOK) < 1 or btext.count(REG_OLD) != 1:
    print('round 17512: the kmGrid registrations are not where this round left them (hook %d, registration %d) - re-read them'
          % (btext.count(HOOK), btext.count(REG_OLD)))
    sys.exit(5)
# The step-hook registration for THIS block is the last one before the grid's paint definition: the same line also appears
# for the Keyboard practice card, and gating that one would point the wrong card at this function.
defoff = btext.find("function paint(){card.querySelector('summary').textContent=T('Customize shortcuts')")
hookpos = btext.rfind(HOOK, 0, defoff)
if defoff < 0 or hookpos < 0 or defoff - hookpos > 2000:
    print('round 17512: could not place the grid step hook against its paint definition - re-read the block')
    sys.exit(5)
btext = btext[:hookpos] + GATE + btext[hookpos:]
btext = btext[:hookpos + len(GATE)] + HOOK_NEW + btext[hookpos + len(GATE) + len(HOOK):]
btext = btext.replace(REG_OLD, REG_NEW)

if html.count(A_OLD) != 1 or html.count(T_OLD) != 1:
    print('round 17512: the section script is not where this round left it - re-read it')
    sys.exit(5)
html = html.replace(A_OLD, A_NEW).replace(T_OLD, T_NEW)

data = btext.encode('utf-8', 'surrogateescape')
new_bundle = 'app-1.' + hashlib.sha1(data).hexdigest()[:10] + '.js'
with open(os.path.join(cwd, new_bundle), 'wb') as fh:
    fh.write(data)
os.remove(bundles[0])
html = html.replace(old_bundle, new_bundle)
open(html_path, 'w', encoding='utf-8', errors='surrogateescape', newline='\n').write(html)
man_path = os.path.join(cwd, 'scripts/bundles.manifest')
man = open(man_path, encoding='utf-8').read()
man = man.replace(old_bundle, new_bundle).replace(old_bundle.split('.')[1], new_bundle.split('.')[1])
open(man_path, 'w', encoding='utf-8', newline='\n').write(man)

with open(os.path.join(cwd, GUARD), 'w', encoding='utf-8', newline='\n') as fh:
    fh.write(GUARD_TEXT)
run(['node', '--check', GUARD])

patch = 'scripts/patch-module-17512.py'
files = ['index.html', new_bundle, GUARD, 'scripts/bundles.manifest', PREP]
base = run(['git', 'rev-parse', 'HEAD'])
subprocess.run([sys.executable, 'scripts/mkpatch.py', patch, base, *files], cwd=cwd, check=True)
manifest = open(os.path.join(cwd, patch), encoding='utf-8').read()


def carried(name, text):
    if ("io.open('%s'" % name) in text:
        return True
    # A bundle is declaration-only by name (its file name IS its hash), so the pair is what carries it.
    if any(line.startswith(('BASEFILE', 'WHOLEFILE')) and ('"%s ' % name) in line for line in text.splitlines()):
        return True
    return any(line.startswith('HUNK') and ('"%s ' % name) in line for line in text.splitlines())


missing = [n for n in files if not carried(n, manifest)]
if missing:
    print('round 17512: the patch names but does not carry: ' + ', '.join(missing))
    sys.exit(5)
print('round 17512: applied, ' + old_bundle + ' -> ' + new_bundle)
