#!/usr/bin/env python3
"""Round 17598 (w13): the Label-in-Name pass stops re-queueing itself on the names it just wrote.

The pass watches the page for `aria-label` changes and re-scans whatever changed - and it writes `aria-label` itself, so
every rename it makes comes back to it 250 ms later as a change worth scanning. It re-reads those buttons (a computed-style
read each) and finds nothing to do, forever, once per rename.

The name it writes is remembered on the element, and an attribute record whose element still carries exactly that name is
skipped. A change that comes from anywhere else - another pass, a language switch, the app's own painters - still queues.

Proof, red first: tests/round17598-the-name-pass-does-not-requeue-its-own-writes.browser.cjs fails on this tree (a second
read lands more than 100 ms after the rename the pass made) and passes with the change, and it holds that an aria-label
changed from outside is still picked up.

Run as: python3 scripts/prep-17598.py [tree]
"""
import os
import shutil
import subprocess
import sys

cwd = os.path.abspath(sys.argv[1] if len(sys.argv) > 1 else os.getcwd())
GUARD = 'tests/round17598-the-name-pass-does-not-requeue-its-own-writes.browser.cjs'
PREP = 'scripts/prep-17598.py'
MARK = 'Round 17598 (w13)'
OLD_A = """  function fix(b) {
    var al = b.getAttribute("aria-label"); if (!al) return;
    var t = visible(b); if (t.length < 2) return;
    var nt = norm(t); if (!nt || norm(al).indexOf(nt) >= 0) return;
    b.setAttribute("aria-label", t + " - " + al);
  }"""
NEW_A = """  function fix(b) {
    var al = b.getAttribute("aria-label"); if (!al) return;
    var t = visible(b); if (t.length < 2) return;
    var nt = norm(t); if (!nt || norm(al).indexOf(nt) >= 0) return;
    var wrote17598 = t + " - " + al;
    b.setAttribute("aria-label", wrote17598);
    /* Round 17598 (w13): the pass watches aria-label and writes aria-label, so every rename came back to it 250 ms later
       as a change worth scanning - a computed-style read per button, forever. The name it wrote is remembered here and an
       attribute record that still carries exactly that name is skipped. */
    try { b.__vpLN17598 = wrote17598; } catch (e) {}
  }"""
OLD_B = """        if (m.type === "childList") { for (var j = 0; j < m.addedNodes.length; j++) queue(m.addedNodes[j]); queue(m.target); }
        else queue(m.target);"""
NEW_B = """        if (m.type === "childList") { for (var j = 0; j < m.addedNodes.length; j++) queue(m.addedNodes[j]); queue(m.target); }
        else if (m.type === "attributes") { if (!(m.target && m.target.__vpLN17598 === m.target.getAttribute("aria-label"))) queue(m.target); }
        else queue(m.target);"""
GUARD_TEXT = r"""// Round 17598 (w13): the Label-in-Name pass watches aria-label and writes aria-label, so every rename it made came back to
// it 250 ms later as a change worth scanning - a computed-style read per button, forever, once per rename.
// This guard watches one button of its own: the pass renames it, and no second read may land more than 100 ms after that
// rename. Then it changes the name from outside and holds that the pass still picks that up.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  await boot();
  await p.waitForTimeout(2500);
  const out = await p.evaluate(async () => {
    const box = document.createElement('div');
    box.id = 'guard17598box';
    // The words sit in a <span>: a button whose children are plain text never reaches getComputedStyle, so a fixture like
    // that measures nothing (two earlier attempts of mine reported 0 reads for exactly this reason).
    box.innerHTML = '<button aria-label="Save the draft"><span>Save changes</span></button>'
      + '<button aria-label="Store the row"><span>Keep it</span></button>';
    document.body.appendChild(box);
    const reads = [];
    const gcs = window.getComputedStyle;
    window.getComputedStyle = function (el, ps) {
      if (el && box.contains(el)) reads.push(performance.now());
      return gcs.call(window, el, ps);
    };
    await new Promise((r) => setTimeout(r, 700));
    const firstWriteAt = reads.length ? reads[0] : 0;
    const afterFirst = reads.filter((t) => t > firstWriteAt + 100).length;
    const renamed = [].slice.call(box.querySelectorAll('button')).map((b) => b.getAttribute('aria-label'));
    // An outside change must still be picked up.
    const b0 = box.querySelector('button');
    b0.setAttribute('aria-label', 'Save the draft');
    await new Promise((r) => setTimeout(r, 700));
    const afterOutside = b0.getAttribute('aria-label');
    window.getComputedStyle = gcs;
    return { reads: reads.length, afterFirst, renamed, afterOutside };
  });
  assert.deepEqual(out.renamed, ['Save changes - Save the draft', 'Keep it - Store the row'],
    'the pass named both buttons (' + JSON.stringify(out.renamed) + ')');
  assert.equal(out.afterFirst, 0, 'the pass does not re-read a button after renaming it ('
    + out.afterFirst + ' late reads of ' + out.reads + ')');
  assert.equal(out.afterOutside, 'Save changes - Save the draft',
    'an aria-label changed from outside is still picked up (' + JSON.stringify(out.afterOutside) + ')');
  console.log('PASS the pass renamed both buttons, made ' + out.afterFirst + ' late reads, and still answered an outside change');
});
"""


def run(c):
    return subprocess.run(c, cwd=cwd, check=True, capture_output=True, text=True).stdout.strip()


subprocess.run(['git', 'fetch', '--quiet', 'origin', '+refs/heads/main:refs/remotes/origin/main'], cwd=cwd, check=True)
subprocess.run(['chmod', '-R', 'u+w', 'tests/fixtures'], cwd=cwd)
reset = subprocess.run(['git', 'reset', '--hard', '--quiet', 'origin/main'], cwd=cwd, capture_output=True, text=True)
if reset.returncode != 0:
    print('round 17598: the tree could not be reset to origin/main (exit %d): %s - refusing to run on a stale tip'
          % (reset.returncode, ((reset.stderr or '') + (reset.stdout or '')).strip()[-300:]))
    sys.exit(5)
if run(['git', 'rev-parse', 'HEAD']) != run(['git', 'rev-parse', 'origin/main']):
    print('round 17598: HEAD is not origin/main after the reset - refusing to run on a stale tip')
    sys.exit(5)
subprocess.run(['git', 'clean', '-fdq', 'app-*.js'], cwd=cwd, check=True)
subprocess.run(['sh', 'scripts/keep-base-bundle.sh', 'origin/main'], cwd=cwd, check=True)

here = os.path.abspath(sys.argv[0])
there = os.path.join(cwd, PREP)
if here != os.path.abspath(there):
    shutil.copyfile(here, there)

html_path = os.path.join(cwd, 'index.html')
html = open(html_path, encoding='utf-8', errors='surrogateescape').read()
if MARK in html:
    print('round 17598: this round is already on main')
    sys.exit(3)
for name, old in (('fix()', OLD_A), ('the observer', OLD_B)):
    if html.count(old) != 1:
        print('round 17598: ' + name + ' appears %d times, expected 1 - re-read it' % html.count(old))
        sys.exit(5)
html = html.replace(OLD_A, NEW_A).replace(OLD_B, NEW_B)
open(html_path, 'w', encoding='utf-8', errors='surrogateescape', newline='\n').write(html)

with open(os.path.join(cwd, GUARD), 'w', encoding='utf-8', newline='\n') as fh:
    fh.write(GUARD_TEXT)
run(['node', '--check', GUARD])

patch = 'scripts/patch-module-17598.py'
files = ['index.html', 'package.json', GUARD, PREP]
base = run(['git', 'rev-parse', 'origin/main'])
if os.path.exists(os.path.join(cwd, patch)):
    os.remove(os.path.join(cwd, patch))
subprocess.run([sys.executable, 'scripts/mkpatch.py', patch, base, '--declarations-only', 'package.json', *files], cwd=cwd, check=True)
manifest = open(os.path.join(cwd, patch), encoding='utf-8').read()


def carried(name, text):
    if ("io.open('%s'" % name) in text:
        return True
    if any(line.startswith(('BASEFILE', 'WHOLEFILE')) and ('"%s ' % name) in line for line in text.splitlines()):
        return True
    return any(line.startswith('HUNK') and ('"%s ' % name) in line for line in text.splitlines())


missing = [n for n in files if not carried(n, manifest)]
if missing:
    print('round 17598: the patch names but does not carry: ' + ', '.join(missing))
    sys.exit(5)
print('round 17598: applied, the pass does not requeue its own writes')
print('base ' + base)
print('files ' + ' '.join(files))
