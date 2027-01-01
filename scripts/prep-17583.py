#!/usr/bin/env python3
"""Round 17583 (w13): a pick in a playlist rebuilds the pick box of every row, not just the one that changed.

The multi-pick decorator walks every row of an open Videos box and, for each one, deletes its pick box and builds a new one
- even when that row's state did not change. Measured with a playlist of 30 videos and pick mode on: one pick adds 30
`.pl-pick-box333` nodes to the list. The pick changes one row.

A row's box is now kept when it already says what the row says: same on/off state and same accessible name. A row that
really changed still gets a new box exactly as before, and a row with no playlist, or pick mode turned off, still loses its
box. The DOM a person sees is the same in every case; what goes away is the churn.

Proof, red first: tests/round17583-a-pick-rebuilds-only-the-row-that-changed.browser.cjs fails on this tree (30 pick boxes
added by one pick) and passes with the change (one), and it holds the picked row's box, the untouched rows' boxes (the same
nodes, still in place) and the full-scan count.

Run as: python3 scripts/prep-17583.py [tree]
"""
import glob
import hashlib
import os
import shutil
import subprocess
import sys

cwd = os.path.abspath(sys.argv[1] if len(sys.argv) > 1 else os.getcwd())
GUARD = 'tests/round17583-a-pick-rebuilds-only-the-row-that-changed.browser.cjs'
PREP = 'scripts/prep-17583.py'
MARK = 'Round 17583 (w13)'
OLD_A = """        var old = row.querySelector(".pl-pick-box333"); if (old) old.remove();
        row.classList.remove("q-picked");
        if (!pl) return;"""
NEW_A = """        var old = row.querySelector(".pl-pick-box333");
        if (!pl) { if (old) old.remove(); row.classList.remove("q-picked"); return; }"""
OLD_B = """        if (!on333()) return;
        var on = pickIx333(pl, id) >= 0;
        var box = document.createElement("button");"""
NEW_B = """        if (!on333()) { if (old) old.remove(); row.classList.remove("q-picked"); return; }
        var on = pickIx333(pl, id) >= 0;
        /* Round 17583 (w13): the box was deleted and rebuilt for every row on every repaint - one pick added 30 of them to
           a 30-video playlist. A box that already says what the row says (same state, same name) is kept; only a row that
           really changed gets a new one. */
        var want17583 = T("Pick") + ": " + (titleFor(id) || id);
        if (old && old.classList.contains("on") === on && old.getAttribute("aria-label") === want17583) {
          row.classList.toggle("q-picked", on);
          return;
        }
        if (old) old.remove();
        var box = document.createElement("button");"""
OLD_C = """    function toggle333(pl, id) {
      var i = pickIx333(pl, id);
      if (i >= 0) plPicked333.splice(i, 1); else plPicked333.push({ pl: pl, id: id });
      decorate333(); paint333();
    }"""
NEW_C = """    function toggle333(pl, id, row17583) {
      var i = pickIx333(pl, id);
      if (i >= 0) plPicked333.splice(i, 1); else plPicked333.push({ pl: pl, id: id });
      decorate333(row17583); paint333();
    }"""
OLD_D = """    function decorate333() {
      Array.prototype.forEach.call(document.querySelectorAll("#plList .plv-box .plv-row[data-vid]"), function (row) {"""
NEW_D = """    function decorate333(only17583) {
      var rows17583 = only17583 ? [only17583] : Array.prototype.slice.call(document.querySelectorAll("#plList .plv-box .plv-row[data-vid]"));
      Array.prototype.forEach.call(rows17583, function (row) {"""
OLD_E = """            toggle333(plOfRow333(row), id);"""
NEW_E = """            toggle333(plOfRow333(row), id, row);"""
OLD_F = """        box.addEventListener("click", function (e) { e.stopPropagation(); toggle333(pl, id); });"""
NEW_F = """        box.addEventListener("click", function (e) { e.stopPropagation(); toggle333(pl, id, row); });"""
GUARD_TEXT = r"""// Round 17583 (w13): a pick in a playlist deleted and rebuilt the pick box of every row in the open Videos box - one pick
// added 30 `.pl-pick-box333` nodes to a 30-video playlist. A box that already says what its row says is kept now; only a row
// that really changed gets a new one.
// This guard opens a 30-video playlist's Videos box, turns pick mode on, picks one row, and holds three things: the picked
// row's box says it is picked, every other row still has the very same box node it had before the pick, and the pick does
// not cost a whole-document rescan of the list.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, c, boot }) => {
  // A playlist of thirty videos, seeded before the page loads: the box this guard measures only exists when a playlist
  // has rows. Ids are eleven characters, which is what the app's own item validator accepts.
  await c.addInitScript(() => {
    const items = [];
    for (let i = 0; i < 30; i++) items.push({ id: ('plv' + i).padEnd(11, 'x').slice(0, 11), title: 'Playlist video ' + i });
    localStorage.setItem('vp-playlists.v1', JSON.stringify([{ name: 'Mix', items }]));
  });
  await boot();
  await p.waitForTimeout(1200);
  await p.locator('#plList .pl-item .plv-chip').first().click({ timeout: 20000 });
  await p.waitForTimeout(800);
  await p.locator('#plPickBtn333').first().click({ timeout: 20000 });
  await p.waitForTimeout(900);
  const boxes = await p.evaluate(() => document.querySelectorAll('#plList .plv-box .plv-row[data-vid] .pl-pick-box333').length);
  assert.ok(boxes >= 20, 'pick mode draws a box on every row of the open playlist (' + boxes + ' boxes)');

  const picked = await p.evaluate(async () => {
    const rows = [].slice.call(document.querySelectorAll('#plList .plv-box .plv-row[data-vid]'));
    rows.forEach((r, i) => { const b = r.querySelector('.pl-pick-box333'); if (b) b.dataset.guard17583 = String(i); });
    window.__added = 0;
    new MutationObserver((recs) => {
      for (const r of recs) for (const n of r.addedNodes) {
        if (n.nodeType === 1 && n.classList && n.classList.contains('pl-pick-box333')) window.__added++;
      }
    }).observe(document.getElementById('plList'), { childList: true, subtree: true });
    window.__scans = 0;
    const oq = Document.prototype.querySelectorAll;
    Document.prototype.querySelectorAll = function (s) {
      const r = oq.call(this, s);
      if (s === '#plList .plv-box .plv-row[data-vid]') window.__scans++;
      return r;
    };
    return rows.length;
  });
  await p.locator('#plList .plv-box .plv-row[data-vid] .plv-open').first().click({ timeout: 20000 });
  await p.waitForTimeout(700);
  const out = await p.evaluate(() => {
    const rows = [].slice.call(document.querySelectorAll('#plList .plv-box .plv-row[data-vid]'));
    const first = rows[0].querySelector('.pl-pick-box333');
    const others = rows.slice(1).map((r) => r.querySelector('.pl-pick-box333'));
    return {
      added: window.__added,
      scans: window.__scans,
      pickedOn: !!(first && first.classList.contains('on')),
      pickedPressed: first ? first.getAttribute('aria-pressed') : null,
      othersSame: others.every((b, i) => b && b.dataset.guard17583 === String(i + 1) && b.isConnected),
      others: others.length
    };
  });
  assert.equal(out.pickedOn, true, 'the picked row says it is picked');
  assert.equal(out.pickedPressed, 'true', 'and its box is pressed');
  assert.equal(out.othersSame, true, 'every other row keeps the very box it had (' + out.others + ' rows)');
  assert.ok(out.added <= 2, 'one pick rebuilds one row\'s box, not all of them (' + out.added + ' pick boxes added for '
    + picked + ' rows)');
  assert.ok(out.scans <= 1, 'one pick does not rescan the list more than once (' + out.scans + ' scans)');
  console.log('PASS one pick added ' + out.added + ' pick box(es) for ' + picked + ' rows, kept the other ' + out.others
    + ' boxes as the same nodes, and cost ' + out.scans + ' scan(s)');
});
"""


def run(c):
    return subprocess.run(c, cwd=cwd, check=True, capture_output=True, text=True).stdout.strip()


subprocess.run(['git', 'fetch', '--quiet', 'origin', '+refs/heads/main:refs/remotes/origin/main'], cwd=cwd, check=True)
subprocess.run(['chmod', '-R', 'u+w', 'tests/fixtures'], cwd=cwd)
reset = subprocess.run(['git', 'reset', '--hard', '--quiet', 'origin/main'], cwd=cwd, capture_output=True, text=True)
if reset.returncode != 0:
    print('round 17583: the tree could not be reset to origin/main (exit %d): %s - refusing to run on a stale tip'
          % (reset.returncode, ((reset.stderr or '') + (reset.stdout or '')).strip()[-300:]))
    sys.exit(5)
if run(['git', 'rev-parse', 'HEAD']) != run(['git', 'rev-parse', 'origin/main']):
    print('round 17583: HEAD is not origin/main after the reset - refusing to run on a stale tip')
    sys.exit(5)
subprocess.run(['git', 'clean', '-fdq', 'app-*.js'], cwd=cwd, check=True)
subprocess.run(['sh', 'scripts/keep-base-bundle.sh', 'origin/main'], cwd=cwd, check=True)

# The prep has to be in the tree, not only in the kit: land.py refuses a commit that cannot carry scripts/prep-<N>.py.
here = os.path.abspath(sys.argv[0])
there = os.path.join(cwd, PREP)
if here != os.path.abspath(there):
    shutil.copyfile(here, there)

html_path = os.path.join(cwd, 'index.html')
html = open(html_path, encoding='utf-8', errors='surrogateescape').read()
bundles = sorted(glob.glob(os.path.join(cwd, 'app-1.*.js')))
if len(bundles) != 1:
    print('round 17583: expected one app-1 bundle, found %d - re-read the tree' % len(bundles))
    sys.exit(5)
old_bundle = os.path.basename(bundles[0])
btext = open(bundles[0], encoding='utf-8', errors='surrogateescape').read()
if MARK in btext:
    print('round 17583: this round is already on main')
    sys.exit(3)
PAIRS = (('the box reset', OLD_A, NEW_A), ('the box build', OLD_B, NEW_B), ('the toggle call', OLD_C, NEW_C),
         ('the decorator signature', OLD_D, NEW_D), ('the row handler', OLD_E, NEW_E), ('the box handler', OLD_F, NEW_F))
for name, old, _new in PAIRS:
    if btext.count(old) != 1:
        print('round 17583: ' + name + ' appears %d times, expected 1 - re-read it' % btext.count(old))
        sys.exit(5)
for _name, old, new in PAIRS:
    btext = btext.replace(old, new)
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

patch = 'scripts/patch-module-17583.py'
files = ['index.html', 'package.json', new_bundle, GUARD, 'scripts/bundles.manifest', PREP]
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
    print('round 17583: the patch names but does not carry: ' + ', '.join(missing))
    sys.exit(5)
print('round 17583: applied, ' + old_bundle + ' -> ' + new_bundle)
print('base ' + base)
print('files ' + ' '.join(files))
