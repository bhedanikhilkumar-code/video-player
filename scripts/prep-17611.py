#!/usr/bin/env python3
"""Round 17611 (w13): the icon pass asks `closest` about the text that can hold an icon, not about every text node.

`sweep()` in the first bundle walks every text node in the body and, before it looks at the text at all, calls
`p.closest('script,style,textarea,svg,.vp-ic')` on each one's parent to skip scripts, styles, textareas, inline svg and
icons already painted. On the boot page that is the single largest JS cost in the five seconds after __vpMainOk:
measured with a CDP profile, `closest` called from `sweep` was 231 ms of a 5 s window, more than any other frame.

Nothing about that order is needed. The answer only matters for a text node that actually holds an icon character, and
the regex test that decides it is a cheap string test on the text the walker already has. Asking it first, and asking
`closest` only for the text that passes, removes the call for every other text node.

Measured on this tree with a counter on Element.prototype.closest for the sweep's own selector:
  boot, 5 s after ready:            139,841 calls  ->  725 / 728 calls (two runs)
  one sweep over 7,280 text nodes:   29,127 calls  ->  14 calls
and the page paints the same 632 icons in both runs, and an icon typed into the page after boot still becomes an icon.

Proof, red first: tests/round17611-the-icon-pass-asks-closest-about-the-text-that-can-hold-an-icon.browser.cjs fails on
this tree ("asked 29127 times over 7280 text nodes") and passes with the change.

Run as: python3 scripts/prep-17611.py [tree]
"""
import glob
import hashlib
import os
import subprocess
import sys

cwd = os.path.abspath(sys.argv[1] if len(sys.argv) > 1 else os.getcwd())
GUARD = 'tests/round17611-the-icon-pass-asks-closest-about-the-text-that-can-hold-an-icon.browser.cjs'
PREP = 'scripts/prep-17611.py'
MARK = 'Round 17611 (w13)'
OLD = """      var p = n.parentElement;
      if (!p || p.closest('script,style,textarea,svg,.vp-ic')) continue;
      if (t.indexOf('\\ufe0f') >= 0) { n.nodeValue = t.replace(/\\ufe0f/g, ''); t = n.nodeValue; }
      re.lastIndex = 0;
      if (re.test(t)) todo.push(n);"""
NEW = """      var p = n.parentElement;
      if (!p) continue;
      /* Round 17611 (w13): the skip test ran before the text was looked at, so every text node on the page paid a
         closest() walk to learn it was not an icon: 29,127 calls for one sweep over 7,280 text nodes, 231 ms of the five
         seconds after __vpMainOk. Only a text node that holds an icon character needs the answer, and the test for that is
         a string test on text the walker already has, so it runs first and closest() runs only for the few that pass.
         round-17611 */
      re.lastIndex = 0;
      if (!re.test(t)) continue;
      if (p.closest('script,style,textarea,svg,.vp-ic')) continue;
      if (t.indexOf('\\ufe0f') >= 0) { n.nodeValue = t.replace(/\\ufe0f/g, ''); t = n.nodeValue; }
      re.lastIndex = 0;
      if (re.test(t)) todo.push(n);"""
GUARD_TEXT = r"""// Round 17611 (w13): the icon pass walks every text node in the body and asked closest('script,style,textarea,svg,.vp-ic')
// on each one's parent before it looked at the text - 29,127 calls for one sweep over 7,280 text nodes on the boot page, the
// largest JS cost in the five seconds after __vpMainOk. The answer is only needed for text that holds an icon character, so
// the cheap string test runs first and closest() runs only for the text that passes it.
// This guard holds both halves: an icon typed into the page still becomes an icon, and the pass no longer asks about every
// text node on the page to find out.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  await boot();
  await p.waitForTimeout(2500);
  const one = await p.evaluate(async () => {
    window.__cl = 0;
    const oc = Element.prototype.closest;
    Element.prototype.closest = function (s) {
      if (s === 'script,style,textarea,svg,.vp-ic') window.__cl++;
      return oc.call(this, s);
    };
    let w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT), nodes = 0;
    while (w.nextNode()) nodes++;
    const para = document.createElement('p');
    para.id = 'sweep-probe';
    para.textContent = 'hello \u{1F50E} world';
    document.body.appendChild(para);
    await new Promise((r) => setTimeout(r, 600));
    return { count: window.__cl, nodes, icon: !!document.querySelector('#sweep-probe .vp-ic') };
  });
  assert.ok(one.nodes > 1000, 'the page has text to walk (' + one.nodes + ' text nodes)');
  assert.ok(one.icon, 'an icon typed into the page becomes an icon');
  assert.ok(one.count <= 200, 'the icon pass asks closest about the text that can hold an icon, not every text node '
    + '(asked ' + one.count + ' times over ' + one.nodes + ' text nodes)');
  console.log('PASS the icon pass asks closest ' + one.count + ' times over ' + one.nodes + ' text nodes, and the icon still paints');
});
"""


def run(c):
    return subprocess.run(c, cwd=cwd, check=True, capture_output=True, text=True).stdout.strip()


# This prep does NOT exit early on an already-applied worktree. The bundle's name is the sha1 of its own bytes, so a second
# run on a base that moved produces a different name - and a patch module left over from the first run then declares a bundle
# the tree does not have ("the commit cannot carry app-1.<x>.js because the tree does not have it", 17611 aborted twice on
# exactly that). Every run therefore rebuilds the tree from origin/main, deletes any module for this round, writes a new one
# and prints the plan it just wrote, so the tree, the module and the plan always come from the same pass.

# The base has to move before anything is written, and a reset that cannot run leaves the tree on the OLD tip - the guard
# then runs against stale code while everything looks green. tests/fixtures carries files that are chmod a-w, which makes
# `git reset --hard` exit 128, so the tree is made writable first, the reset's status is fatal, and the tip is read back.
subprocess.run(['git', 'fetch', '--quiet', 'origin', '+refs/heads/main:refs/remotes/origin/main'], cwd=cwd, check=True)
subprocess.run(['chmod', '-R', 'u+w', 'tests/fixtures'], cwd=cwd)
reset = subprocess.run(['git', 'reset', '--hard', '--quiet', 'origin/main'], cwd=cwd, capture_output=True, text=True)
if reset.returncode != 0:
    print('round 17611: the tree could not be reset to origin/main (exit %d): %s - refusing to run on a stale tip'
          % (reset.returncode, ((reset.stderr or '') + (reset.stdout or '')).strip()[-300:]))
    sys.exit(5)
if run(['git', 'rev-parse', 'HEAD']) != run(['git', 'rev-parse', 'origin/main']):
    print('round 17611: HEAD is not origin/main after the reset - refusing to run on a stale tip')
    sys.exit(5)
subprocess.run(['git', 'clean', '-fdq', 'app-*.js'], cwd=cwd, check=True)
subprocess.run(['sh', 'scripts/keep-base-bundle.sh', 'origin/main'], cwd=cwd, check=True)

html_path = os.path.join(cwd, 'index.html')
html = open(html_path, encoding='utf-8', errors='surrogateescape').read()
if MARK in html:
    print('round 17611: this round is already on main')
    sys.exit(3)

# The icon pass lives in the first bundle: app-1.<hash>.js, named in index.html and in scripts/bundles.manifest.
bundles = sorted(glob.glob(os.path.join(cwd, 'app-1.*.js')))
if len(bundles) != 1:
    print('round 17611: expected one app-1 bundle, found %d - re-read the tree' % len(bundles))
    sys.exit(5)
old_bundle = os.path.basename(bundles[0])
btext = open(bundles[0], encoding='utf-8', errors='surrogateescape').read()
if btext.count(OLD) != 1:
    print('round 17611: the icon sweep text appears %d times, expected 1 - re-read it' % btext.count(OLD))
    sys.exit(5)
btext = btext.replace(OLD, NEW)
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

patch = 'scripts/patch-module-17611.py'
files = ['index.html', new_bundle, GUARD, 'scripts/bundles.manifest', PREP, 'package.json']
base = run(['git', 'rev-parse', 'origin/main'])
stale = os.path.join(cwd, patch)
if os.path.exists(stale):
    os.remove(stale)
subprocess.run([sys.executable, 'scripts/mkpatch.py', patch, base, *files], cwd=cwd, check=True)
manifest = open(os.path.join(cwd, patch), encoding='utf-8').read()


def carried(name, text):
    if ("io.open('%s'" % name) in text:
        return True
    if any(line.startswith(('BASEFILE', 'WHOLEFILE')) and ('"%s ' % name) in line for line in text.splitlines()):
        return True
    return any(line.startswith('HUNK') and ('"%s ' % name) in line for line in text.splitlines())


missing = [n for n in files if not carried(n, manifest)]
if missing:
    print('round 17611: the patch names but does not carry: ' + ', '.join(missing))
    sys.exit(5)
print('round 17611: applied, ' + old_bundle + ' -> ' + new_bundle)
print('round 17611: plan patch=' + patch + ' bundle=' + new_bundle + ' files=' + ','.join(files))
