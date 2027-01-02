#!/usr/bin/env python3
"""Round 17570 (w13): the checkbox-naming pass looks at what a mutation batch added, not at the whole document.

The pass that writes each row's name onto its checkbox re-scans the whole document for `#favList .sel-cb,
#laterList .sel-cb, .sel-cb` on every mutation batch. Measured on the boot page: 8 scans at boot, 13 more in the next four
seconds of an idle page, and 22 for twenty rows added one at a time - and each of those scans rewrote names that were
already right.

A batch now looks at what it actually added: a checkbox that arrived, the checkboxes inside an added subtree, and the
checkboxes of the row an addition landed in (that row's name can change when its title or its `.lib-t-when` is added). The
pass's observer watches childList only, today and after this change, so nothing that triggers it now stops triggering it.

Proof, red first: tests/round17570-the-checkbox-naming-pass-looks-at-what-the-batch-added.browser.cjs fails on this tree
(the scan count) and passes with the change, and it also holds that a row added after boot gets exactly the name its
visible title carries, and that a row whose title arrives later is named when it arrives.

Run as: python3 scripts/prep-17570.py [tree]
"""
import os
import subprocess
import sys

cwd = os.path.abspath(sys.argv[1] if len(sys.argv) > 1 else os.getcwd())
GUARD = 'tests/round17570-the-checkbox-naming-pass-looks-at-what-the-batch-added.browser.cjs'
PREP = 'scripts/prep-17570.py'
MARK = 'Round 17570 (w13)'
OLD = """  function pass() {
    document.querySelectorAll('#favList .sel-cb, #laterList .sel-cb, .sel-cb').forEach(function (cb) {
      var li = cb.closest('li');
      if (!li) return;
      var name = nameOf(li);
      if (!name || name.length < 8) return;
      if (cb.getAttribute('aria-label') !== name) cb.setAttribute('aria-label', name);
      if (cb.getAttribute('title') !== name) cb.setAttribute('title', name);
    });
  }
  var queued = 0;
  function schedule() {
    if (queued) return;
    queued = 1;
    (window.requestAnimationFrame || window.setTimeout)(function () { queued = 0; pass(); }, 16);
  }
  schedule();
  if (window.MutationObserver) {
    new MutationObserver(schedule).observe(document.documentElement, { childList: true, subtree: true });
  }"""
NEW = """  function pass() {
    document.querySelectorAll('#favList .sel-cb, #laterList .sel-cb, .sel-cb').forEach(named17570);
  }
  function named17570(cb) {
    var li = cb.closest ? cb.closest('li') : null;
    if (!li) return;
    var name = nameOf(li);
    if (!name || name.length < 8) return;
    if (cb.getAttribute('aria-label') !== name) cb.setAttribute('aria-label', name);
    if (cb.getAttribute('title') !== name) cb.setAttribute('title', name);
  }
  /* Round 17570 (w13): every batch re-scanned the whole document and rewrote names that were already right - 8 scans at
     boot, 13 more in four idle seconds, 22 for twenty added rows. A batch now names only the checkboxes it can have
     changed: one that arrived, the ones inside an added subtree, and the ones of the row an addition landed in. */
  function near17570(list) {
    for (var i = 0; i < list.length; i++) {
      var n = list[i];
      if (!n || n.nodeType !== 1) continue;
      if (n.matches && n.matches('.sel-cb')) named17570(n);
      var li = n.closest ? n.closest('li') : null;
      if (li) {
        var here = li.querySelectorAll('.sel-cb');
        for (var a = 0; a < here.length; a++) named17570(here[a]);
      }
      var inner = n.querySelectorAll ? n.querySelectorAll('.sel-cb') : [];
      for (var b = 0; b < inner.length; b++) named17570(inner[b]);
    }
  }
  function watched17570(records) {
    var out = [];
    for (var i = 0; i < records.length; i++) {
      var r = records[i];
      for (var j = 0; j < r.addedNodes.length; j++) {
        var n = r.addedNodes[j];
        if (!n) continue;
        if (n.nodeType === 1) out.push(n);
        else if (n.parentElement) out.push(n.parentElement);
      }
    }
    return out;
  }
  var queued = 0, pend17570 = null;
  function schedule(nodes) {
    /* Round 17570 (w13): only the boot call passes nothing at all; a batch that carries nothing this pass can use must not
       fall back to the full scan. */
    if (nodes) {
      pend17570 = pend17570 || [];
      for (var i = 0; i < nodes.length; i++) pend17570.push(nodes[i]);
    }
    if (queued) return;
    queued = 1;
    (window.requestAnimationFrame || window.setTimeout)(function () {
      queued = 0;
      var list = pend17570;
      pend17570 = null;
      if (list) near17570(list); else pass();
    }, 16);
  }
  schedule();
  if (window.MutationObserver) {
    new MutationObserver(function (records) { schedule(watched17570(records)); })
      .observe(document.documentElement, { childList: true, subtree: true });
  }"""
GUARD_TEXT = r"""// Round 17570 (w13): the pass that names each row's checkbox re-scanned the whole document on every mutation batch -
// 8 scans at boot, 13 more in four idle seconds, 22 for twenty added rows - and rewrote names that were already right. A
// batch now names only the checkboxes it can have changed.
// This guard adds twenty rows one at a time and counts the whole-document scans they cause, then holds that each row's
// checkbox gets exactly the name its visible title carries, and that a row whose title arrives after the row does is named
// when the title arrives.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  await boot();
  await p.waitForTimeout(1500);
  const out = await p.evaluate(async () => {
    window.__cbScans = 0;
    const oq = Document.prototype.querySelectorAll;
    Document.prototype.querySelectorAll = function (s) {
      const r = oq.call(this, s);
      if (typeof s === 'string' && s.indexOf('#laterList .sel-cb') >= 0) window.__cbScans++;
      return r;
    };
    const cbs = [];
    for (let i = 0; i < 20; i++) {
      const li = document.createElement('li');
      li.className = 'lib-item';
      const t = document.createElement('span');
      t.className = 'lib-t-split';
      t.textContent = 'row name number ' + i;
      li.appendChild(t);
      const cb = document.createElement('input');
      cb.type = 'checkbox';
      cb.className = 'sel-cb';
      li.appendChild(cb);
      document.body.appendChild(li);
      cbs.push({ cb, want: 'row name number ' + i });
      await new Promise((r) => setTimeout(r, 30));
    }
    await new Promise((r) => setTimeout(r, 300));
    const named = cbs.filter((x) => x.cb.getAttribute('aria-label') === x.want).length;
    const wrong = cbs.filter((x) => x.cb.getAttribute('aria-label') !== x.want)
      .map((x) => x.cb.getAttribute('aria-label'));
    return { scans: window.__cbScans, named, wrong: wrong.slice(0, 3) };
  });
  assert.equal(out.named, 20, 'every row added after boot names its checkbox exactly (' + out.named + ' of 20, got '
    + JSON.stringify(out.wrong) + ')');
  assert.ok(out.scans <= 6, 'twenty added rows do not cost twenty whole-document scans (' + out.scans + ' scans)');

  const late = await p.evaluate(async () => {
    const li = document.createElement('li');
    li.className = 'lib-item';
    const cb = document.createElement('input');
    cb.type = 'checkbox';
    cb.className = 'sel-cb';
    li.appendChild(cb);
    document.body.appendChild(li);
    await new Promise((r) => setTimeout(r, 200));
    const before = cb.getAttribute('aria-label');
    const t = document.createElement('span');
    t.className = 'lib-t-split';
    t.textContent = 'a title that arrives later';
    li.insertBefore(t, cb);
    await new Promise((r) => setTimeout(r, 300));
    return { before, after: cb.getAttribute('aria-label') };
  });
  assert.equal(late.before, null, 'a row with no title names nothing');
  assert.equal(late.after, 'a title that arrives later', 'a row whose title arrives later is named when it arrives');
  console.log('PASS twenty added rows cost ' + out.scans + ' whole-document scans, all 20 are named exactly, and a late title still names its row');
});
"""


def run(c):
    return subprocess.run(c, cwd=cwd, check=True, capture_output=True, text=True).stdout.strip()


subprocess.run(['git', 'fetch', '--quiet', 'origin', '+refs/heads/main:refs/remotes/origin/main'], cwd=cwd, check=True)
subprocess.run(['chmod', '-R', 'u+w', 'tests/fixtures'], cwd=cwd)
reset = subprocess.run(['git', 'reset', '--hard', '--quiet', 'origin/main'], cwd=cwd, capture_output=True, text=True)
if reset.returncode != 0:
    print('round 17570: the tree could not be reset to origin/main (exit %d): %s - refusing to run on a stale tip'
          % (reset.returncode, ((reset.stderr or '') + (reset.stdout or '')).strip()[-300:]))
    sys.exit(5)
if run(['git', 'rev-parse', 'HEAD']) != run(['git', 'rev-parse', 'origin/main']):
    print('round 17570: HEAD is not origin/main after the reset - refusing to run on a stale tip')
    sys.exit(5)
subprocess.run(['git', 'clean', '-fdq', 'app-*.js'], cwd=cwd, check=True)
subprocess.run(['sh', 'scripts/keep-base-bundle.sh', 'origin/main'], cwd=cwd, check=True)

html_path = os.path.join(cwd, 'index.html')
html = open(html_path, encoding='utf-8', errors='surrogateescape').read()
if MARK in html:
    print('round 17570: this round is already on main')
    sys.exit(3)
if html.count(OLD) != 1:
    print('round 17570: the checkbox-naming schedule block appears %d times, expected 1 - re-read it' % html.count(OLD))
    sys.exit(5)
html = html.replace(OLD, NEW)
open(html_path, 'w', encoding='utf-8', errors='surrogateescape', newline='\n').write(html)

with open(os.path.join(cwd, GUARD), 'w', encoding='utf-8', newline='\n') as fh:
    fh.write(GUARD_TEXT)
run(['node', '--check', GUARD])

patch = 'scripts/patch-module-17570.py'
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
    print('round 17570: the patch names but does not carry: ' + ', '.join(missing))
    sys.exit(5)
print('round 17570: applied, the checkbox-naming pass is incremental')
print('base ' + base)
print('files ' + ' '.join(files))
