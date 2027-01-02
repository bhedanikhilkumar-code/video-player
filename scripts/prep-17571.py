#!/usr/bin/env python3
"""Round 17571 (w13): the checkbox's name is read from the row instead of from a copy of it.

nameOf() cloned the row's title span, deleted every `.lib-t-when` from the copy and read the copy's text - a clone per row
per pass, 250 of them for twenty added rows on the boot page. The same text can be read from the row itself: walk its child
nodes, skip a `.lib-t-when` subtree, collect the rest. Nothing is copied and the page is not touched.

The name must not move by a byte: this is a rewrite of how the same string is read, so the guard holds three rows and
compares each checkbox's aria-label to the exact string the row shows - a normal name, a name the row cut and prefixed with
"...", and a row carrying a `.lib-t-when` that must not appear in the name.

Proof, red first: tests/round17571-the-name-is-read-from-the-row-not-a-copy-of-it.browser.cjs fails on this tree (the clone
count) and passes with the change, with all three names byte-for-byte what they were.

Run as: python3 scripts/prep-17571.py [tree]
"""
import os
import subprocess
import sys

cwd = os.path.abspath(sys.argv[1] if len(sys.argv) > 1 else os.getcwd())
GUARD = 'tests/round17571-the-name-is-read-from-the-row-not-a-copy-of-it.browser.cjs'
PREP = 'scripts/prep-17571.py'
MARK = 'Round 17571 (w13)'
OLD = """  function nameOf(li) {
    var split = li.querySelector('.lib-t-split');
    if (split && split.getAttribute('title')) return split.getAttribute('title').trim();
    var open = li.querySelector('.lib-open span') || li.querySelector('.lib-t-split');
    if (!open) return '';
    var copy = open.cloneNode(true);
    var when = copy.querySelectorAll ? copy.querySelectorAll('.lib-t-when') : [];
    for (var i = 0; i < when.length; i++) when[i].parentNode.removeChild(when[i]);
    var text = (copy.textContent || '').replace(/^…/, '').trim();"""
NEW = """  /* Round 17571 (w13): the name was read from a copy of the row's title span - cloneNode, delete every `.lib-t-when` from
     the copy, read the copy's text - which is a clone per row per pass (250 of them for twenty added rows). The same string
     is read from the row itself: walk the child nodes, skip a `.lib-t-when` subtree, collect the rest. Nothing is copied. */
  function textExceptWhen17571(node) {
    var out = '';
    for (var c = node.firstChild; c; c = c.nextSibling) {
      if (c.nodeType === 3) { out += c.nodeValue; continue; }
      if (c.nodeType !== 1) continue;
      if (c.classList && c.classList.contains('lib-t-when')) continue;
      out += textExceptWhen17571(c);
    }
    return out;
  }
  function nameOf(li) {
    var split = li.querySelector('.lib-t-split');
    if (split && split.getAttribute('title')) return split.getAttribute('title').trim();
    var open = li.querySelector('.lib-open span') || li.querySelector('.lib-t-split');
    if (!open) return '';
    var text = (textExceptWhen17571(open) || '').replace(/^…/, '').trim();"""
GUARD_TEXT = r"""// Round 17571 (w13): nameOf() read a row's name by cloning the row's title span, deleting every `.lib-t-when` from the
// copy and reading the copy's text - a clone per row per pass. The same string is read from the row itself now.
// This guard holds the name still, byte for byte, in the three cases the name is built from - a normal name, a name the row
// cut and prefixed with "...", and a row carrying a `.lib-t-when` that must stay out of the name - and counts the clones
// the pass still makes for twenty added rows.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  await boot();
  await p.waitForTimeout(1500);
  const out = await p.evaluate(async () => {
    window.__cl = 0;
    const oc = Node.prototype.cloneNode;
    Node.prototype.cloneNode = function (d) {
      if (this.nodeType === 1 && this.matches && this.matches('.lib-t-split, .lib-open span, .lib-t-when')) window.__cl++;
      return oc.call(this, d);
    };
    const build = (html) => {
      const li = document.createElement('li');
      li.className = 'lib-item';
      li.innerHTML = html + '<input type="checkbox" class="sel-cb">';
      document.body.appendChild(li);
      return li.querySelector('.sel-cb');
    };
    const normal = build('<span class="lib-t-split">A normal row name</span>');
    const cut = build('<span class="lib-t-split">\u2026A name the row had to cut</span>');
    const when = build('<span class="lib-open"><span>Row with a when<span class="lib-t-when">2 days ago</span></span></span>');
    await new Promise((r) => setTimeout(r, 400));
    const names = {
      normal: normal.getAttribute('aria-label'),
      cut: cut.getAttribute('aria-label'),
      when: when.getAttribute('aria-label')
    };
    window.__cl = 0;
    for (let i = 0; i < 20; i++) {
      const li = document.createElement('li');
      li.className = 'lib-item';
      const t = document.createElement('span');
      t.className = 'lib-t-split';
      t.textContent = 'row added after boot ' + i;
      li.appendChild(t);
      const cb = document.createElement('input');
      cb.type = 'checkbox';
      cb.className = 'sel-cb';
      li.appendChild(cb);
      document.body.appendChild(li);
      await new Promise((r) => setTimeout(r, 30));
    }
    await new Promise((r) => setTimeout(r, 300));
    return { names, clones: window.__cl };
  });
  assert.equal(out.names.normal, 'A normal row name', 'a normal row names its checkbox exactly (' + JSON.stringify(out.names.normal) + ')');
  assert.equal(out.names.cut, 'A name the row had to cut', 'a name the row cut and prefixed with "..." loses the prefix and nothing else (' + JSON.stringify(out.names.cut) + ')');
  assert.equal(out.names.when, 'Row with a when', 'a row carrying a .lib-t-when keeps it out of the name (' + JSON.stringify(out.names.when) + ')');
  assert.ok(out.clones <= 2, 'naming the rows does not clone them (' + out.clones + ' clones for twenty added rows)');
  console.log('PASS the three names are byte-for-byte what they were (' + JSON.stringify(out.names) + ') and twenty added rows cost ' + out.clones + ' clones');
});
"""


def run(c):
    return subprocess.run(c, cwd=cwd, check=True, capture_output=True, text=True).stdout.strip()


subprocess.run(['git', 'fetch', '--quiet', 'origin', '+refs/heads/main:refs/remotes/origin/main'], cwd=cwd, check=True)
subprocess.run(['chmod', '-R', 'u+w', 'tests/fixtures'], cwd=cwd)
reset = subprocess.run(['git', 'reset', '--hard', '--quiet', 'origin/main'], cwd=cwd, capture_output=True, text=True)
if reset.returncode != 0:
    print('round 17571: the tree could not be reset to origin/main (exit %d): %s - refusing to run on a stale tip'
          % (reset.returncode, ((reset.stderr or '') + (reset.stdout or '')).strip()[-300:]))
    sys.exit(5)
if run(['git', 'rev-parse', 'HEAD']) != run(['git', 'rev-parse', 'origin/main']):
    print('round 17571: HEAD is not origin/main after the reset - refusing to run on a stale tip')
    sys.exit(5)
subprocess.run(['git', 'clean', '-fdq', 'app-*.js'], cwd=cwd, check=True)
subprocess.run(['sh', 'scripts/keep-base-bundle.sh', 'origin/main'], cwd=cwd, check=True)

html_path = os.path.join(cwd, 'index.html')
html = open(html_path, encoding='utf-8', errors='surrogateescape').read()
if MARK in html:
    print('round 17571: this round is already on main')
    sys.exit(3)
if html.count(OLD) != 1:
    print('round 17571: the nameOf clone block appears %d times, expected 1 - re-read it' % html.count(OLD))
    sys.exit(5)
html = html.replace(OLD, NEW)
open(html_path, 'w', encoding='utf-8', errors='surrogateescape', newline='\n').write(html)

with open(os.path.join(cwd, GUARD), 'w', encoding='utf-8', newline='\n') as fh:
    fh.write(GUARD_TEXT)
run(['node', '--check', GUARD])

patch = 'scripts/patch-module-17571.py'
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
    print('round 17571: the patch names but does not carry: ' + ', '.join(missing))
    sys.exit(5)
print('round 17571: applied, the name is read from the row')
print('round 17571: plan patch=' + patch + ' files=' + ' '.join(files))
