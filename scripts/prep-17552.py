#!/usr/bin/env python3
"""Round 17552 (w13): the dir="auto" pass looks at what a mutation batch added, not at the whole document.

The pass that puts dir="auto" on a name shown on the page watches the whole document for child and text changes and, for
every batch, re-scans the document with eight selectors. On the boot page that is 44 full scans in the five seconds after
__vpMainOk, 53 ms of querySelectorAll, and each of those scans returned one element - the work is the traversal, not the
answer.

A batch now looks at what it actually added or retyped: the added elements, their descendants, and the parent of a changed
text node. The full scan still runs once a second, so an element that starts matching without any child or text change
(it gained a class) is still picked up, as it is today.

Proof, red first: tests/round17552-the-dir-pass-looks-at-what-the-batch-added.browser.cjs fails on this tree (the scan
count) and passes with the change, and it also holds that a row added after boot and a name that gains its class later
both still get dir="auto".

Run as: python3 scripts/prep-17552.py [tree]
"""
import hashlib
import os
import subprocess
import sys

cwd = os.path.abspath(sys.argv[1] if len(sys.argv) > 1 else os.getcwd())
GUARD = 'tests/round17552-the-dir-pass-looks-at-what-the-batch-added.browser.cjs'
PREP = 'scripts/prep-17552.py'
MARK = 'Round 17552 (w13)'
OLD = """  var queued = 0;
  function schedule() {
    if (queued) return;
    queued = 1;
    (window.requestAnimationFrame || window.setTimeout)(function () { queued = 0; pass(); }, 16);
  }
  schedule();
  if (window.MutationObserver) {
    new MutationObserver(schedule).observe(document.documentElement, { childList: true, subtree: true, characterData: true });
  }"""
OLD = """    + ' li.lib-item .lib-t-split, li.lib-item .lib-t-head, #recoverySource346';
  function pass() {
    var els = document.querySelectorAll(SEL);
    for (var i = 0; i < els.length; i++) {
      var el = els[i];
      if (!(el.textContent || '').trim()) continue;
      if (el.getAttribute('dir') !== 'auto') el.setAttribute('dir', 'auto');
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
NEW = """    + ' li.lib-item .lib-t-split, li.lib-item .lib-t-head, #recoverySource346';
  function pass() {
    var els = document.querySelectorAll(SEL);
    for (var i = 0; i < els.length; i++) {
      var el = els[i];
      if (!(el.textContent || '').trim()) continue;
      if (el.getAttribute('dir') !== 'auto') el.setAttribute('dir', 'auto');
    }
  }
  /* Round 17552 (w13): every batch re-scanned the whole document for the eight selectors above - 44 scans in the five
     seconds after __vpMainOk on an 800-row library, 53 ms of querySelectorAll, each one returning a single element. A batch
     now looks only at what it added or retyped: the added elements, their descendants, and the parent of a changed text
     node. The full scan still runs once a second, so an element that starts matching without any child or text change
     (it gained a class) is still picked up, as it is today. */
  function applyTo(el) {
    if (!el || el.nodeType !== 1) return;
    if (!(el.textContent || '').trim()) return;
    if (el.getAttribute('dir') !== 'auto') el.setAttribute('dir', 'auto');
  }
  function near(list) {
    for (var i = 0; i < list.length; i++) {
      var n = list[i];
      if (!n || n.nodeType !== 1) continue;
      if (n.matches && n.matches(SEL)) applyTo(n);
      var inner = n.querySelectorAll ? n.querySelectorAll(SEL) : [];
      for (var j = 0; j < inner.length; j++) applyTo(inner[j]);
    }
  }
  function watched17552(records) {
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
  var queued = 0, pend17552 = null;
  function schedule(nodes) {
    /* Round 17552 (w13): a batch that carries nothing this pass can use must not fall back to the full scan - only the
       boot call and the one-second sweep pass nothing at all. The first cut of this round did fall back, and twenty added
       rows still cost seventeen whole-document scans. */
    if (nodes) {
      pend17552 = pend17552 || [];
      for (var i = 0; i < nodes.length; i++) pend17552.push(nodes[i]);
    }
    if (queued) return;
    queued = 1;
    (window.requestAnimationFrame || window.setTimeout)(function () {
      queued = 0;
      var list = pend17552;
      pend17552 = null;
      if (list) near(list); else pass();
    }, 16);
  }
  schedule();
  if (window.MutationObserver) {
    new MutationObserver(function (records) { schedule(watched17552(records)); })
      .observe(document.documentElement, { childList: true, subtree: true, characterData: true });
  }
  setInterval(pass, 1000);"""
GUARD_TEXT = r"""// Round 17552 (w13): the dir="auto" pass re-scanned the whole document for its eight selectors on every mutation batch -
// 44 full scans in the five seconds after __vpMainOk on an 800-row library, 53 ms of querySelectorAll, each scan returning
// one element. A batch now looks only at what it added or retyped; the full scan still runs once a second as the backstop
// for an element that starts matching without a child or text change.
// This guard adds twenty rows one at a time and counts the whole-document scans they cause, then holds that both a row
// added after boot and a name that gains its class later still get dir="auto".
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  await boot();
  await p.waitForTimeout(1500);
  const out = await p.evaluate(async () => {
    window.__dirScans = 0;
    const oq = Document.prototype.querySelectorAll;
    Document.prototype.querySelectorAll = function (s) {
      const r = oq.call(this, s);
      if (typeof s === 'string' && s.indexOf('#recoverySource346') >= 0) window.__dirScans++;
      return r;
    };
    const spans = [];
    for (let i = 0; i < 20; i++) {
      const li = document.createElement('li');
      li.className = 'lib-item';
      const span = document.createElement('span');
      span.className = 'lib-t-split';
      span.textContent = 'row added after boot ' + i;
      li.appendChild(span);
      document.body.appendChild(li);
      spans.push(span);
      await new Promise((r) => setTimeout(r, 30));
    }
    await new Promise((r) => setTimeout(r, 300));
    const marked = spans.filter((s) => s.getAttribute('dir') === 'auto').length;
    return { scans: window.__dirScans, marked };
  });
  assert.equal(out.marked, 20, 'every row added after boot gets dir="auto" at once (' + out.marked + ' of 20)');
  assert.ok(out.scans <= 6, 'twenty added rows do not cost twenty whole-document scans (' + out.scans + ' scans)');

  const late = await p.evaluate(async () => {
    const box = document.createElement('div');
    const span = document.createElement('span');
    span.textContent = 'a name that gains its class later';
    box.appendChild(span);
    document.body.appendChild(box);
    await new Promise((r) => setTimeout(r, 300));
    const before = span.getAttribute('dir');
    span.className = 'file-name';
    await new Promise((r) => setTimeout(r, 1600));
    return { before, after: span.getAttribute('dir') };
  });
  assert.equal(late.before, null, 'the name is not marked before it matches anything');
  assert.equal(late.after, 'auto', 'a name that gains its class later is still marked by the one-second sweep');
  console.log('PASS twenty added rows cost ' + out.scans + ' whole-document scans, all 20 got dir="auto", and a late class still does');
});
"""


def run(c):
    return subprocess.run(c, cwd=cwd, check=True, capture_output=True, text=True).stdout.strip()


html_path = os.path.join(cwd, 'index.html')
# This prep does not exit early on an already-applied worktree: a second run on a base that moved names the bundle
# differently, and a module left over from the first run then declares a bundle the tree does not have (17542 aborted twice
# on exactly that). Every run rebuilds from origin/main, deletes this round's module, writes a new one and prints the plan.

subprocess.run(['git', 'fetch', '--quiet', 'origin', '+refs/heads/main:refs/remotes/origin/main'], cwd=cwd, check=True)
subprocess.run(['chmod', '-R', 'u+w', 'tests/fixtures'], cwd=cwd)
reset = subprocess.run(['git', 'reset', '--hard', '--quiet', 'origin/main'], cwd=cwd, capture_output=True, text=True)
if reset.returncode != 0:
    print('round 17552: the tree could not be reset to origin/main (exit %d): %s - refusing to run on a stale tip'
          % (reset.returncode, ((reset.stderr or '') + (reset.stdout or '')).strip()[-300:]))
    sys.exit(5)
if run(['git', 'rev-parse', 'HEAD']) != run(['git', 'rev-parse', 'origin/main']):
    print('round 17552: HEAD is not origin/main after the reset - refusing to run on a stale tip')
    sys.exit(5)
subprocess.run(['git', 'clean', '-fdq', 'app-*.js'], cwd=cwd, check=True)
subprocess.run(['sh', 'scripts/keep-base-bundle.sh', 'origin/main'], cwd=cwd, check=True)

html = open(html_path, encoding='utf-8', errors='surrogateescape').read()
if MARK in html:
    print('round 17552: this round is already on main')
    sys.exit(3)
if html.count(OLD) != 1:
    print('round 17552: the dir pass schedule block appears %d times, expected 1 - re-read it' % html.count(OLD))
    sys.exit(5)
html = html.replace(OLD, NEW)
open(html_path, 'w', encoding='utf-8', errors='surrogateescape', newline='\n').write(html)

with open(os.path.join(cwd, GUARD), 'w', encoding='utf-8', newline='\n') as fh:
    fh.write(GUARD_TEXT)
run(['node', '--check', GUARD])

patch = 'scripts/patch-module-17552.py'
files = ['index.html', 'package.json', GUARD, PREP]
base = run(['git', 'rev-parse', 'origin/main'])
if os.path.exists(os.path.join(cwd, patch)):
    os.remove(os.path.join(cwd, patch))
subprocess.run([sys.executable, 'scripts/mkpatch.py', '--declarations-only', 'package.json', patch, base, *files], cwd=cwd, check=True)
pkg = subprocess.run(['git', 'show', base + ':package.json'], cwd=cwd, check=True, capture_output=True).stdout
with open(os.path.join(cwd, patch), 'a', encoding='utf-8') as fh:
    fh.write('\nBASEFILE_41 = "package.json %s"\n' % hashlib.sha256(pkg).hexdigest())
manifest = open(os.path.join(cwd, patch), encoding='utf-8').read()


def carried(name, text):
    if ("io.open('%s'" % name) in text:
        return True
    if any(line.startswith(('BASEFILE', 'WHOLEFILE')) and ('"%s ' % name) in line for line in text.splitlines()):
        return True
    return any(line.startswith('HUNK') and ('"%s ' % name) in line for line in text.splitlines())


missing = [n for n in files if not carried(n, manifest)]
if missing:
    print('round 17552: the patch names but does not carry: ' + ', '.join(missing))
    sys.exit(5)
print('round 17552: applied, dir pass is incremental')
print('round 17552: plan patch=' + patch + ' files=' + ','.join(files))
