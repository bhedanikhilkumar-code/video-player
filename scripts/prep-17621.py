#!/usr/bin/env python3
"""Round 17621 (w13): the Label-in-Name pass reads every button before it writes any of them.

`fix(b)` reads a button's children through getComputedStyle (to skip sr-only and hidden ones) and then writes its
`aria-label`. Done one button at a time, the next button's read lands after that write, and a write invalidates style for the
page - so the pass trades one write for one recalculation. In a CDP trace of the five seconds after __vpMainOk the pass's
`flush` held 281 of the page's 503 style recalculations, 365 ms of the 1439 ms spent recalculating.

`scan` and `flush` now work in two passes: every label is worked out first (reads only), then every label is written (writes
only). The names are the same strings in the same order.

Proof, red first: tests/round17621-the-name-pass-reads-before-it-writes.browser.cjs fails on this tree (a computed-style read
lands between the first and last rename of one flush) and passes with the change, and it holds that the names are the ones
the pass has always produced.

Run as: python3 scripts/prep-17621.py [tree]
"""
import os
import shutil
import subprocess
import sys

cwd = os.path.abspath(sys.argv[1] if len(sys.argv) > 1 else os.getcwd())
GUARD = 'tests/round17621-the-name-pass-reads-before-it-writes.browser.cjs'
PREP = 'scripts/prep-17621.py'
MARK = 'Round 17621 (w13)'
OLD = """  function scan(root) {
    if (!root || root.nodeType !== 1) return;
    if (root.matches && root.matches("button,[role=button],a[href]")) fix(root);
    var all = root.querySelectorAll ? root.querySelectorAll("button[aria-label],[role=button][aria-label],a[href][aria-label]") : [];
    for (var i = 0; i < all.length; i++) fix(all[i]);
  }
  var pending = new Set(), queued = false;
  function flush() {
    queued = false; var list = Array.from(pending); pending.clear();
    list.forEach(function (n) { if (n.isConnected) scan(n); });
  }"""
NEW = """  /* Round 17621 (w13): fix() reads a button's children through getComputedStyle and then writes its aria-label, so the next
     button's read landed after that write and forced a recalculation of the page - 281 of the five-second window's 503
     recalcs sat in this pass's flush, 365 ms. Every label is worked out first (reads only) and written afterwards (writes
     only) now, in scan() and across everything flush() has queued. */
  function targets17621(root, out) {
    if (!root || root.nodeType !== 1) return out;
    if (root.matches && root.matches("button,[role=button],a[href]")) out.push(root);
    var all = root.querySelectorAll ? root.querySelectorAll("button[aria-label],[role=button][aria-label],a[href][aria-label]") : [];
    for (var i = 0; i < all.length; i++) out.push(all[i]);
    return out;
  }
  function labelFor17621(b) {
    var al = b.getAttribute("aria-label"); if (!al) return null;
    var t = visible(b); if (t.length < 2) return null;
    var nt = norm(t); if (!nt || norm(al).indexOf(nt) >= 0) return null;
    return [b, t + " - " + al];
  }
  function writeAll17621(writes) {
    for (var i = 0; i < writes.length; i++) {
      writes[i][0].setAttribute("aria-label", writes[i][1]);
      try { writes[i][0].__vpLN17598 = writes[i][1]; } catch (e) {}
    }
  }
  function scan(root) {
    var list = targets17621(root, []), writes = [];
    for (var i = 0; i < list.length; i++) { var w = labelFor17621(list[i]); if (w) writes.push(w); }
    writeAll17621(writes);
  }
  var pending = new Set(), queued = false;
  function flush() {
    queued = false; var list = Array.from(pending); pending.clear();
    var targets = [], writes = [];
    for (var i = 0; i < list.length; i++) if (list[i].isConnected) targets17621(list[i], targets);
    for (var k = 0; k < targets.length; k++) { var w = labelFor17621(targets[k]); if (w) writes.push(w); }
    writeAll17621(writes);
  }"""
GUARD_TEXT = '// Round 17621 (w13): the Label-in-Name pass read a button\'s children through getComputedStyle and then wrote its\n// aria-label, one button at a time - so the next button\'s read landed after that write and forced a style recalculation of\n// the page (281 of the 503 recalcs in the five seconds after __vpMainOk, 365 ms). It works every label out first and writes\n// afterwards now.\n// This guard watches one flush and records reads and writes in the order they happen. The write side is patched on\n// setAttribute, not watched with a MutationObserver: observer callbacks are delivered as microtasks, so every write would\n// arrive after all the reads and the order would read backwards (my first attempt at this guard did exactly that and saw\n// "no reads between the writes" on the base).\nconst assert = require(\'node:assert/strict\');\nrequire(\'./round538-harness.cjs\')(async ({ p, boot }) => {\n  await boot();\n  await p.waitForTimeout(2500);\n  const out = await p.evaluate(async () => {\n    const seq = [];\n    const box = document.createElement(\'div\');\n    box.id = \'guard17621box\';\n    // The words sit in a <span>: a button whose children are plain text never reaches getComputedStyle, so a fixture like\n    // that measures nothing (two earlier attempts of mine reported 0 reads for exactly this reason).\n    box.innerHTML = \'<button aria-label="Save the draft"><span>Save changes</span></button>\'\n      + \'<button aria-label="Store the row"><span>Keep it</span></button>\'\n      + \'<button aria-label="Open the panel"><span>Show panel</span><span class="sr-only">extra words</span></button>\';\n    const sa = Element.prototype.setAttribute;\n    Element.prototype.setAttribute = function (n, v) {\n      if (n === \'aria-label\' && box.contains(this)) seq.push(\'w\');\n      return sa.call(this, n, v);\n    };\n    const gcs = window.getComputedStyle;\n    window.getComputedStyle = function (el, ps) {\n      if (el && box.contains(el)) seq.push(\'r\');\n      return gcs.call(window, el, ps);\n    };\n    document.body.appendChild(box);\n    await new Promise((r) => setTimeout(r, 800));\n    Element.prototype.setAttribute = sa;\n    window.getComputedStyle = gcs;\n    const firstW = seq.indexOf(\'w\');\n    const lastW = seq.lastIndexOf(\'w\');\n    const between = firstW < 0 ? -1 : seq.slice(firstW, lastW + 1).filter((x) => x === \'r\').length;\n    const labels = [].slice.call(box.querySelectorAll(\'button\')).map((b) => b.getAttribute(\'aria-label\'));\n    return { writes: seq.filter((x) => x === \'w\').length, reads: seq.filter((x) => x === \'r\').length, between, labels };\n  });\n  assert.ok(out.writes > 0, \'the pass renamed the buttons (\' + out.writes + \' writes, \' + out.reads + \' reads)\');\n  assert.equal(out.between, 0, \'no computed-style read lands between the first and the last rename of a flush (\'\n    + out.between + \' did)\');\n  assert.deepEqual(out.labels, [\'Save changes - Save the draft\', \'Keep it - Store the row\', \'Show panel - Open the panel\'],\n    \'the names are the ones the pass has always produced (\' + JSON.stringify(out.labels) + \')\');\n  console.log(\'PASS the flush made \' + out.writes + \' renames and \' + out.reads + \' reads with none between them\');\n});\n'


def run(c):
    return subprocess.run(c, cwd=cwd, check=True, capture_output=True, text=True).stdout.strip()


subprocess.run(['git', 'fetch', '--quiet', 'origin', '+refs/heads/main:refs/remotes/origin/main'], cwd=cwd, check=True)
subprocess.run(['chmod', '-R', 'u+w', 'tests/fixtures'], cwd=cwd)
reset = subprocess.run(['git', 'reset', '--hard', '--quiet', 'origin/main'], cwd=cwd, capture_output=True, text=True)
if reset.returncode != 0:
    print('round 17621: the tree could not be reset to origin/main (exit %d): %s - refusing to run on a stale tip'
          % (reset.returncode, ((reset.stderr or '') + (reset.stdout or '')).strip()[-300:]))
    sys.exit(5)
if run(['git', 'rev-parse', 'HEAD']) != run(['git', 'rev-parse', 'origin/main']):
    print('round 17621: HEAD is not origin/main after the reset - refusing to run on a stale tip')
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
    print('round 17621: this round is already on main')
    sys.exit(3)
if html.count(OLD) != 1:
    print('round 17621: the scan/flush block appears %d times, expected 1 - re-read it' % html.count(OLD))
    sys.exit(5)
html = html.replace(OLD, NEW)
open(html_path, 'w', encoding='utf-8', errors='surrogateescape', newline='\n').write(html)

with open(os.path.join(cwd, GUARD), 'w', encoding='utf-8', newline='\n') as fh:
    fh.write(GUARD_TEXT)
run(['node', '--check', GUARD])

patch = 'scripts/patch-module-17621.py'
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
    print('round 17621: the patch names but does not carry: ' + ', '.join(missing))
    sys.exit(5)
print('round 17621: applied, the name pass reads before it writes')
print('base ' + base)
print('files ' + ' '.join(files))
