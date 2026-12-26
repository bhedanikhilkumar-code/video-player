#!/usr/bin/env python3
"""Round 9849's own re-apply: fetch the tip, reset, put the snooze wake check back into whatever app-1 bundle is there,
relink its name, regenerate the patch module, and print the four lines land.py reads."""
import os, re, subprocess, sys

root = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
os.chdir(root)
TEST = 'tests/round9849-a-snooze-wakes-while-the-app-stays-open.browser.cjs'
MARK = '__vpSnoozeWake9849'

def sh(*args, **kw):
    return subprocess.run(args, capture_output=True, text=True, **kw)

sh('git', 'fetch', '--quiet', 'origin', '+refs/heads/main:refs/remotes/origin/main')
sh('git', 'reset', '--hard', '--quiet', 'origin/main')
base = sh('git', 'rev-parse', 'HEAD').stdout.strip()

tracked = sh('git', 'ls-files', 'app-1.*.js').stdout.split()
if len(tracked) != 1:
    sys.exit('expected one tracked app-1 bundle, found %r' % (tracked,))
old = tracked[0]

body = open(old, encoding='utf-8').read()
if MARK not in body:
    anchor = "  renderLib();\n  function backupCheckSummary(text) {"
    if body.count(anchor) != 1:
        sys.exit('the wake-check anchor is not where this round left it')
    add = '''  // Round 9849 (timers lane): the wake-up check rode every list repaint, and nothing scheduled one, so a snooze that
  // ran out while the app stayed open never came back - measured: a row with four seconds left was still dimmed and
  // still stamped eleven seconds later, with no note. This asks the same question on a clock, and repaints only when
  // one is actually due, so an open page keeps the promise its own row made.
  window.__vpSnoozeWake9849 = function () {
    var now = Date.now(), due = false;
    lib.later.forEach(function (it) { if (typeof it.snoozeUntil === "number" && it.snoozeUntil > 0 && it.snoozeUntil <= now) due = true; });
    if (due) renderLib();
    return due;
  };
  setInterval(window.__vpSnoozeWake9849, 10000);
'''
    open(old, 'w', encoding='utf-8').write(body.replace(anchor, "  renderLib();\n" + add + "  function backupCheckSummary(text) {"))

rel = sh('node', 'scripts/vp-relink.cjs', old)
if rel.returncode != 0:
    sys.exit(rel.stderr or rel.stdout)
m = re.search(r'renamed \S+ -> (\S+) and relinked', rel.stdout)
if not m:
    sys.exit('the relink did not name the new bundle: %r' % rel.stdout)
new = m.group(1)

# the test file is untracked, so the reset kept it; make sure it is the round's own copy
sh('cp', '/tmp/r9849.cjs', TEST)

mk = sh('python3', 'scripts/mkpatch.py', 'scripts/patch-9849.py', base, 'index.html', new, TEST)
if mk.returncode != 0:
    sys.exit(mk.stderr or mk.stdout)

# the bundle this round deletes is a file the patch does not carry, so its base hash has to be declared too
import hashlib
blob = subprocess.run(['git', 'show', '%s:%s' % (base, old)], capture_output=True).stdout
digest = hashlib.sha256(blob).hexdigest()
mod = open('scripts/patch-9849.py', encoding='utf-8').read().split('\n')
for i, line in enumerate(mod):
    if line.startswith('F0 = base64'):
        mod.insert(i, 'WHOLEFILE_9 = "%s %s absent"' % (old, digest))
        break
open('scripts/patch-9849.py', 'w', encoding='utf-8').write('\n'.join(mod))

print('base %s' % base)
print('files index.html %s %s scripts/patch-9849.py' % (new, TEST))
print('delete %s' % old)
print('patch scripts/patch-9849.py')
