#!/usr/bin/env python3
"""Round 17628 (w12): the icon-pass guard counts the boot sweeps, so its number stops depending on a 600 ms window."""
import io, os, shutil, subprocess, sys
sys.dont_write_bytecode = True
ROOT = sys.argv[1] if len(sys.argv) > 1 else '.'
G = os.path.join(ROOT, 'tests/round17553-the-icon-pass-asks-closest-about-the-text-that-can-hold-an-icon.browser.cjs')
REG = os.path.join(ROOT, 'docs', 'guard-health.md')
FILES = ['scripts/prep-17628.py', 'tests/round17553-the-icon-pass-asks-closest-about-the-text-that-can-hold-an-icon.browser.cjs', 'docs/guard-health.md']
MARK = 'Round 17628'
SRC = r'''// Round 17553 (w13): the icon pass walks every text node in the body and asked closest('script,style,textarea,svg,.vp-ic')
// on each one's parent before it looked at the text - 29,127 calls for one sweep over 7,280 text nodes on the boot page, the
// largest JS cost in the five seconds after __vpMainOk. The answer is only needed for text that holds an icon character, so
// the cheap string test runs first and closest() runs only for the text that passes it.
// This guard holds both halves: an icon typed into the page still becomes an icon, and the pass no longer asks about every
// text node on the page to find out.
//
// Round 17628 (w12): the count was taken AFTER boot - the wrapper went in once the page was up, then a probe paragraph was
// added and 600 ms of counting followed. The boot page's own full-document sweeps never entered the number, so a per-root
// sweep after one small mutation (a handful of asks) looked the same as the old ask-every-node order, and the bound of 200
// only held because the count started late. It read 13382 on one tip, 6691 on the next and 1 in another lane's run, all on
// the same code. The wrapper goes in before boot now (addInitScript) so the count covers the page's own sweeps, and the bound
// is the one round 17611 measured deterministically (<= 2000 against ~270 today).
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await p.addInitScript(() => {
    window.__cl17553 = 0;
    const oc = Element.prototype.closest;
    Element.prototype.closest = function (s) {
      if (s === 'script,style,textarea,svg,.vp-ic') window.__cl17553++;
      return oc.call(this, s);
    };
  });
  await boot();
  await p.waitForTimeout(2500);
  const one = await p.evaluate(async () => {
    let w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT), nodes = 0;
    while (w.nextNode()) nodes++;
    const para = document.createElement('p');
    para.id = 'sweep-probe';
    para.textContent = 'hello \u{1F50E} world';
    document.body.appendChild(para);
    await new Promise((r) => setTimeout(r, 800));
    return { count: window.__cl17553, nodes, icon: !!document.querySelector('#sweep-probe .vp-ic') };
  });
  assert.ok(one.nodes > 1000, 'the page has text to walk (' + one.nodes + ' text nodes)');
  assert.ok(one.icon, 'an icon typed into the page becomes an icon');
  assert.ok(one.count <= 2000, 'the icon pass asks closest about the text that can hold an icon, not every text node '
    + '(asked ' + one.count + ' times over ' + one.nodes + ' text nodes)');
  console.log('PASS the icon pass asks closest ' + one.count + ' times over ' + one.nodes + ' text nodes, and the icon still paints');
});

'''


ROW = """
## The icon-pass guard counted from after boot, so its number moved with the tip

`round17553-the-icon-pass-asks-closest-about-the-text-that-can-hold-an-icon` installed its `closest` wrapper AFTER boot and
counted for 600 ms around one probe paragraph. The page's own full-document sweeps never entered the number, so the figure was
whatever a per-root sweep happened to do inside that window: 13382 on one tip, 6691 on the next, and 1 in another lane's run,
all on the same code. The bound of 200 only held because the count started late.

Round 17611 replaced the pass's order and measured it deterministically (270 asks over 6690 text nodes). This round gives the
old guard the same shape: the wrapper goes in through addInitScript before boot, so the count covers the sweeps the page runs
on its own, and the bound is 2000. Clean: 20 s, 264 asks over 6729 text nodes.

Red-first: with the pass's order reverted (closest asked before the cheap string test) the guard is RED at 8440 asks over 6729
text nodes. The old counting shape also reds on that mutation, so this repair is about the number being stable, not about new
coverage - round 17611 carries that.
"""
io.open(G, 'w', encoding='utf-8').write(SRC)


def plan(base):
    print('base ' + base)
    print('files ' + ' '.join(FILES))
    print('patch scripts/patch-module-17628.py')


def git_head():
    return subprocess.run(['git', 'rev-parse', 'HEAD'], cwd=ROOT, capture_output=True, text=True).stdout.strip()


def base_reg(commit):
    out = subprocess.run(['git', 'show', commit + ':docs/guard-health.md'], cwd=ROOT, capture_output=True, text=True)
    return out.stdout if out.returncode == 0 else ''


if MARK in base_reg('HEAD'):
    print('this round is already on main, stopping')
    sys.exit(3)

try:
    here = io.open(G, encoding='utf-8').read()
    reg0 = io.open(REG, encoding='utf-8').read()
except FileNotFoundError:
    here, reg0 = '', ''

if MARK in here and MARK in reg0:
    print('already')
    plan(git_head())
    sys.exit(0)

if '## The icon-pass guard counted from after boot' not in reg0:
    io.open(REG, 'w', encoding='utf-8').write(reg0.rstrip('\n') + '\n' + ROW)
_dest = os.path.join(ROOT, 'scripts', 'prep-17628.py')
if os.path.abspath(__file__) != os.path.abspath(_dest):
    shutil.copy(__file__, _dest)
base = git_head()
subprocess.run([sys.executable, '-B', 'scripts/mkpatch.py', 'scripts/patch-module-17628.py', base] + FILES, cwd=ROOT, check=True,
               stdout=subprocess.DEVNULL, env=dict(os.environ, PYTHONDONTWRITEBYTECODE='1'))
back = io.open(G, encoding='utf-8').read()
if 'Round 17628' not in back or 'addInitScript' not in back:
    sys.exit('carry check failed: the guard is not the repaired one')
if '## The icon-pass guard counted from after boot' not in io.open(REG, encoding='utf-8').read():
    sys.exit('carry check failed: the register does not record the repair')
plan(base)
