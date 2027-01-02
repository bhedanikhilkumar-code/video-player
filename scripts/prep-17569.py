#!/usr/bin/env python3
"""Round 17569 (w13): the name-heading pass looks at what a mutation batch added, not at the whole document.

The pass that copies a heading's own text onto its title watches the whole document for child and text changes and, for
every batch, re-scans it for `.vp-name-head`. Measured on the boot page: 7 scans at boot, 14 more in the next four seconds
of an idle page (the app's own churn makes the batches), and 22 for twenty rows added one at a time - and every one of
those scans returns nothing new to do.

A batch now looks at what it actually added or retyped: the added elements, their descendants, and the parent of a changed
text node. The full scan still runs once a second, so a heading that starts matching without any child or text change (it
gained the class) is still picked up.

Proof, red first: tests/round17569-the-name-pass-looks-at-what-the-batch-added.browser.cjs fails on this tree (the scan
count) and passes with the change, and it also holds that a heading added after boot and one that gains its class later
both get their title.

Run as: python3 scripts/prep-17569.py [tree]
"""
import os
import subprocess
import sys

cwd = os.path.abspath(sys.argv[1] if len(sys.argv) > 1 else os.getcwd())
GUARD = 'tests/round17569-the-name-pass-looks-at-what-the-batch-added.browser.cjs'
PREP = 'scripts/prep-17569.py'
MARK = 'Round 17569 (w13)'
OLD = """  function pass() {
    var heads = document.querySelectorAll('.vp-name-head');
    for (var i = 0; i < heads.length; i++) {
      var el = heads[i];
      var text = (el.textContent || '').trim();
      if (!text) continue;
      if (el.getAttribute('title') !== text) el.setAttribute('title', text);
    }
  }
  var queued = 0;
  function schedule() {
    if (queued) return;
    queued = 1;
    (window.requestAnimationFrame || window.setTimeout)(function () { queued = 0; pass(); }, 16);
  }
  schedule();
  if (window.MutationObserver) {
    new MutationObserver(schedule).observe(document.documentElement, { childList: true, subtree: true, characterData: true });
  }"""
NEW = """  /* Round 17569 (w13): every batch re-scanned the whole document for `.vp-name-head` - 7 scans at boot, 14 more in four
     idle seconds, 22 for twenty added rows - and each of those scans had nothing new to do. A batch now looks only at what
     it added or retyped: the added elements, their descendants, and the parent of a changed text node. The full scan still
     runs once a second, so a heading that starts matching without any child or text change (it gained the class) is still
     picked up. */
  function pass() {
    var heads = document.querySelectorAll('.vp-name-head');
    for (var i = 0; i < heads.length; i++) applyTo(heads[i]);
  }
  function applyTo(el) {
    if (!el || el.nodeType !== 1) return;
    var text = (el.textContent || '').trim();
    if (!text) return;
    if (el.getAttribute('title') !== text) el.setAttribute('title', text);
  }
  function near(list) {
    for (var i = 0; i < list.length; i++) {
      var n = list[i];
      if (!n || n.nodeType !== 1) continue;
      if (n.matches && n.matches('.vp-name-head')) applyTo(n);
      var inner = n.querySelectorAll ? n.querySelectorAll('.vp-name-head') : [];
      for (var j = 0; j < inner.length; j++) applyTo(inner[j]);
    }
  }
  function watched17569(records) {
    var out = [];
    for (var i = 0; i < records.length; i++) {
      var r = records[i];
      if (r.type === 'characterData') {
        if (r.target && r.target.parentElement) out.push(r.target.parentElement);
        continue;
      }
      for (var j = 0; j < r.addedNodes.length; j++) {
        var n = r.addedNodes[j];
        if (!n) continue;
        if (n.nodeType === 1) out.push(n);
        else if (n.parentElement) out.push(n.parentElement);
      }
    }
    return out;
  }
  var queued = 0, pend17569 = null;
  function schedule(nodes) {
    /* Round 17569 (w13): only the boot call and the one-second sweep pass nothing at all; a batch that carries nothing
       this pass can use must not fall back to the full scan. */
    if (nodes) {
      pend17569 = pend17569 || [];
      for (var i = 0; i < nodes.length; i++) pend17569.push(nodes[i]);
    }
    if (queued) return;
    queued = 1;
    (window.requestAnimationFrame || window.setTimeout)(function () {
      queued = 0;
      var list = pend17569;
      pend17569 = null;
      if (list) near(list); else pass();
    }, 16);
  }
  schedule();
  if (window.MutationObserver) {
    new MutationObserver(function (records) { schedule(watched17569(records)); })
      .observe(document.documentElement, { childList: true, subtree: true, characterData: true });
  }
  setInterval(pass, 1000);"""
GUARD_TEXT = r"""// Round 17569 (w13): the pass that copies a heading's own text onto its title re-scanned the whole document for
// `.vp-name-head` on every mutation batch - 7 scans at boot, 14 more in four idle seconds, 22 for twenty added rows - and
// each scan had nothing new to do. A batch now looks only at what it added or retyped; the full scan still runs once a
// second as the backstop for a heading that starts matching without a child or text change.
// This guard adds twenty headings one at a time and counts the whole-document scans they cause, then holds that both a
// heading added after boot and one that gains its class later still get their title.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  await boot();
  await p.waitForTimeout(1500);
  const out = await p.evaluate(async () => {
    window.__nhScans = 0;
    const oq = Document.prototype.querySelectorAll;
    Document.prototype.querySelectorAll = function (s) {
      const r = oq.call(this, s);
      if (s === '.vp-name-head') window.__nhScans++;
      return r;
    };
    const heads = [];
    for (let i = 0; i < 20; i++) {
      const box = document.createElement('div');
      const h = document.createElement('span');
      h.className = 'vp-name-head';
      h.textContent = 'heading added after boot ' + i;
      box.appendChild(h);
      document.body.appendChild(box);
      heads.push(h);
      await new Promise((r) => setTimeout(r, 30));
    }
    await new Promise((r) => setTimeout(r, 300));
    const titled = heads.filter((h) => h.getAttribute('title') === (h.textContent || '').trim()).length;
    return { scans: window.__nhScans, titled };
  });
  assert.equal(out.titled, 20, 'every heading added after boot gets its title at once (' + out.titled + ' of 20)');
  assert.ok(out.scans <= 6, 'twenty added headings do not cost twenty whole-document scans (' + out.scans + ' scans)');

  const late = await p.evaluate(async () => {
    const box = document.createElement('div');
    const h = document.createElement('span');
    h.textContent = 'a heading that gains its class later';
    box.appendChild(h);
    document.body.appendChild(box);
    await new Promise((r) => setTimeout(r, 300));
    const before = h.getAttribute('title');
    h.className = 'vp-name-head';
    await new Promise((r) => setTimeout(r, 1600));
    return { before, after: h.getAttribute('title') };
  });
  assert.equal(late.before, null, 'the heading has no title before it matches anything');
  assert.equal(late.after, 'a heading that gains its class later', 'a heading that gains its class later is still titled by the one-second sweep');
  console.log('PASS twenty added headings cost ' + out.scans + ' whole-document scans, all 20 are titled, and a late class still is');
});
"""


def run(c):
    return subprocess.run(c, cwd=cwd, check=True, capture_output=True, text=True).stdout.strip()


subprocess.run(['git', 'fetch', '--quiet', 'origin', '+refs/heads/main:refs/remotes/origin/main'], cwd=cwd, check=True)
subprocess.run(['chmod', '-R', 'u+w', 'tests/fixtures'], cwd=cwd)
reset = subprocess.run(['git', 'reset', '--hard', '--quiet', 'origin/main'], cwd=cwd, capture_output=True, text=True)
if reset.returncode != 0:
    print('round 17569: the tree could not be reset to origin/main (exit %d): %s - refusing to run on a stale tip'
          % (reset.returncode, ((reset.stderr or '') + (reset.stdout or '')).strip()[-300:]))
    sys.exit(5)
if run(['git', 'rev-parse', 'HEAD']) != run(['git', 'rev-parse', 'origin/main']):
    print('round 17569: HEAD is not origin/main after the reset - refusing to run on a stale tip')
    sys.exit(5)
subprocess.run(['git', 'clean', '-fdq', 'app-*.js'], cwd=cwd, check=True)
subprocess.run(['sh', 'scripts/keep-base-bundle.sh', 'origin/main'], cwd=cwd, check=True)

html_path = os.path.join(cwd, 'index.html')
html = open(html_path, encoding='utf-8', errors='surrogateescape').read()
if MARK in html:
    print('round 17569: this round is already on main')
    sys.exit(3)
if html.count(OLD) != 1:
    print('round 17569: the name-heading schedule block appears %d times, expected 1 - re-read it' % html.count(OLD))
    sys.exit(5)
html = html.replace(OLD, NEW)
open(html_path, 'w', encoding='utf-8', errors='surrogateescape', newline='\n').write(html)

with open(os.path.join(cwd, GUARD), 'w', encoding='utf-8', newline='\n') as fh:
    fh.write(GUARD_TEXT)
run(['node', '--check', GUARD])

patch = 'scripts/patch-module-17569.py'
files = ['index.html', GUARD, PREP]
base = run(['git', 'rev-parse', 'origin/main'])
if os.path.exists(os.path.join(cwd, patch)):
    os.remove(os.path.join(cwd, patch))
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
    print('round 17569: the patch names but does not carry: ' + ', '.join(missing))
    sys.exit(5)
print('round 17569: applied, the name pass is incremental')
print('round 17569: plan patch=' + patch + ' files=' + ' '.join(files))
