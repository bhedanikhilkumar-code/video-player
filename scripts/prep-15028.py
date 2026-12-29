#!/usr/bin/env python3
"""Round ROUNDNUM (w22): the storage card names every store that can grow.

Measured on the base (390x844, the card opened from #storChkBtn with a store seeded the way the app writes it):
the top five rows read

    Settings 3.8 KB
    Other data (vp-recall.v1) 0.4 KB
    Player controls 0.2 KB
    Other data (vp-smart.v1) 0.1 KB
    Other data (vp-practice-loops.v1) 0.1 KB

- three of five rows are raw keys, and two of them are things a person made: the A-B practice loops they saved per
video (round 65, included in library backups) and the files they hid from the shelf (up to forty, device only). The
card's own comment says the small flags stay unnamed on purpose ("a raw key for a one-word choice is not worth a
name"), and that is fine for a flag that holds one word - but these two grow with the library, so the unnamed bucket
is where the biggest rows end up.

This round names them, in all three languages, and adds a guard that holds the line: seed a store where the loops and
the hidden list are bigger than any flag, open the card, and fail if any row above the flag cap reads "Other data
(vp-...)".
"""
import hashlib
import io
import os
import re
import subprocess
import sys

NUM = os.environ.get('VP_NUM') or (sys.argv[1] if len(sys.argv) > 1 else 'NUM')
GUARD = 'tests/round%s-the-storage-card-names-every-big-store.browser.cjs' % NUM
CAP = 120

NAMES_ANCHOR = '"vp-break301.v1": "Break in progress" };'
NAMES_NEW = ('"vp-break301.v1": "Break in progress",\n'
             '      /* Round %s (w22): two stores a person builds and the card showed as raw keys, measured as three of the top\n'
             '         five rows: the A-B practice loops kept per video (round 65, backed up with the library) and the files hidden\n'
             '         from the shelf (round 505, up to forty, device only). The small flags around them stay unnamed on purpose -\n'
             '         these two grow with the library, so the unnamed bucket was where the biggest rows landed. */\n'
             '      "vp-practice-loops.v1": "Practice loops", "vp-lp-hidden.v1": "Hidden from the shelf" };' % NUM)

TR_ANCHOR = '"Damaged copy:": ["\u0916\u0930\u093e\u092c \u0915\u0949\u092a\u0940:", "\u0aac\u0a97\u0aa1\u0ac7\u0ab2\u0ac0 \u0a95\u0acb\u0aaa\u0ac0:"],'
TR_NEW = (TR_ANCHOR
          + chr(10)
          + '   /* Round ' + NUM + ' (w22): the one name above that had no row yet ("Practice loops" already has one), in the the card paints in - in this map, not a'
          + chr(10)
          + '      runtime add, so the coverage check that reads every T() key finds them. */'
          + chr(10)
          + '   "Hidden from the shelf": ["\u0936\u0947\u0932\u094d\u092b\u093c \u0938\u0947 \u0938\u094d\u0939\u093f\u092a\u093e\u090f \u0917\u090f", "\u0ab6\u0ac7\u0ab2\u0acd\u0aab\u0aae\u0abe\u0a82\u0aa5\u0ac0 \u0a9b\u0ac1\u0aaa\u0abe\u0ab5\u0ac7\u0ab2\u0abe"],')

GUARD_SRC = r'''// Round ROUNDNUM (w22): the storage card names every store that can grow.
//
// Measured on the base: with a library-sized store seeded, three of the card's top five rows were raw keys -
// "Other data (vp-recall.v1) 0.4 KB", "Other data (vp-smart.v1) 0.1 KB" and "Other data (vp-practice-loops.v1) 0.1 KB".
// The last two are things a person made (A-B practice loops per video, the files hidden from the shelf), and both grow
// with the library, so the unnamed bucket is exactly where the biggest rows land.
//
// This seeds a store where those two are bigger than any flag (more than FLAG_CAP characters), opens the card, and asks
// two questions: the two stores are listed under their names, and no row above the cap reads "Other data (vp-...)".
// Small flags may stay unnamed - that is the card's stated policy - but a store that grows may not.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  const FLAG_CAP = 120;
  const BIG = ['vp-practice-loops.v1', 'vp-lp-hidden.v1'];
  const SMALL = ['vp-onetab.v1', 'vp-eyewatch.v1'];
  await p.evaluate(() => {
    localStorage.clear(); sessionStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    const loops = {};
    for (let v = 0; v < 6; v++) {
      loops['file:clip' + v + '.mp4'] = [
        { a: 10.5 + v, b: 22.25 + v, name: 'Chorus ' + v },
        { a: 40 + v, b: 52 + v, name: 'Solo ' + v },
      ];
    }
    localStorage.setItem('vp-practice-loops.v1', JSON.stringify(loops));
    localStorage.setItem('vp-lp-hidden.v1', JSON.stringify(Array.from({ length: 24 }, (_, i) => 'file:hidden-' + i + '.mp4')));
    localStorage.setItem('vp-onetab.v1', '1');
    localStorage.setItem('vp-eyewatch.v1', '1');
  });
  await boot();
  await p.waitForTimeout(1200);
  await p.evaluate(() => { const b = document.getElementById('storChkBtn'); if (b) b.click(); });
  await p.waitForTimeout(500);
  // every kind of saved data, not only the biggest five
  await p.evaluate(() => {
    const panel = document.getElementById('storChkPanel');
    const more = [...panel.querySelectorAll('button')].find((b) => /more kinds of saved data|Show only the biggest/.test(b.textContent || ''));
    if (more) more.click();
  });
  await p.waitForTimeout(400);
  const out = await p.evaluate((caps) => {
    const panel = document.getElementById('storChkPanel');
    const rows = [...panel.querySelectorAll('.bin-row')].map((r) => (r.textContent || '').replace(/\s+/g, ' ').trim());
    const namer = window.__vpStoreName9462;
    const keys = Object.keys(localStorage).filter((k) => k.indexOf('vp-') === 0);
    const sizes = {};
    keys.forEach((k) => { sizes[k] = k.length + (localStorage.getItem(k) || '').length; });
    const names = {};
    keys.forEach((k) => { names[k] = namer ? String(namer(k) || '') : ''; });
    return { rows, keys, sizes, names, cap: caps };
  }, FLAG_CAP);
  const big = out.keys.filter((k) => out.sizes[k] > FLAG_CAP && k.indexOf('vp-corrupt-') !== 0);
  const unnamedBig = big.filter((k) => !out.names[k]);
  assert.deepEqual(unnamedBig, [], 'every store above ' + FLAG_CAP + ' characters has a name: ' + JSON.stringify({ big, names: out.names, rows: out.rows }));
  for (const k of BIG) {
    assert.ok(out.sizes[k] > FLAG_CAP, k + ' is seeded above the flag cap: ' + out.sizes[k]);
    assert.ok(out.names[k], k + ' has a name: ' + JSON.stringify(out.names));
    const raw = out.rows.find((r) => r.indexOf('Other data (' + k + ')') >= 0);
    assert.equal(raw, undefined, 'no row shows ' + k + ' as other data: ' + JSON.stringify(out.rows));
  }
  const loopRow = out.rows.find((r) => r.indexOf('Practice loops') === 0);
  const hideRow = out.rows.find((r) => r.indexOf('Hidden from the shelf') === 0);
  assert.ok(loopRow, 'the card lists the practice loops under their name: ' + JSON.stringify(out.rows));
  assert.ok(hideRow, 'and the hidden shelf too: ' + JSON.stringify(out.rows));
  assert.deepEqual(errors, []);
  console.log('PASS every store above ' + FLAG_CAP + ' characters is named: ' + loopRow + ' | ' + hideRow);
}).catch((error) => { console.error(error); process.exitCode = 1; });
'''


def read(p):
    return io.open(p, encoding='utf-8').read()


def write(p, t):
    d = os.path.dirname(p)
    if d:
        os.makedirs(d, exist_ok=True)
    io.open(p, 'w', encoding='utf-8', newline='\n').write(t)


def patch_bundle():
    olds = sorted(subprocess.check_output(['git', 'ls-files', 'app-1.*.js']).decode().split())
    if len(olds) != 1:
        raise SystemExit('round %s: expected one app-1 bundle, found %r' % (NUM, olds))
    old = olds[0]
    s = read(old)
    if '"vp-practice-loops.v1": "Practice loops"' in s:
        raise SystemExit('round %s: the store names are already in %s' % (NUM, old))
    for name, anchor in (('NAMES', NAMES_ANCHOR), ('translation block', TR_ANCHOR)):
        if s.count(anchor) != 1:
            raise SystemExit('round %s: the %s anchor appears %d times' % (NUM, name, s.count(anchor)))
    s = s.replace(NAMES_ANCHOR, NAMES_NEW, 1)
    s = s.replace(TR_ANCHOR, TR_NEW, 1)
    data = s.encode('utf-8')
    name = 'app-1.' + hashlib.sha1(data).hexdigest()[:10] + '.js'
    open(name, 'wb').write(data)
    os.remove(old)
    html = read('index.html')
    if html.count('src="%s"' % old) != 1:
        raise SystemExit('round %s: index.html does not name %s once' % (NUM, old))
    write('index.html', html.replace('src="%s"' % old, 'src="%s"' % name))
    man = [l for l in read('scripts/bundles.manifest').splitlines() if l.strip()]
    out = []
    for line in man:
        parts = line.split()
        out.append('%s %s' % (name, name.split('.')[1]) if parts and parts[0] == old else line)
    write('scripts/bundles.manifest', '\n'.join(out) + '\n')
    return old, name


def settle_tree(base):
    """The tree has to be the base before the edits are applied: land.py re-runs this prep on a tree an earlier attempt
    already patched, and a second application finds the old bundle gone. The base is the one land.py is landing on."""
    if not base:
        return
    subprocess.check_call(['git', 'reset', '--hard', '-q', base])
    html = subprocess.check_output(['git', 'show', '%s:index.html' % base]).decode()
    keep = re.search(r'app-1\.[a-f0-9]*\.js', html).group(0)
    tracked = set(subprocess.check_output(['git', 'ls-files', 'app-1.*.js']).decode().split())
    for f in sorted(os.listdir('.')):
        if not re.match(r'^app-1\.[a-f0-9]*\.js$', f) or f == keep or f in tracked:
            continue
        os.remove(f)


if __name__ == '__main__':
    settle_tree(os.environ.get('VP_BASE'))
    if not re.match(r'^\d+$', NUM):
        raise SystemExit('round %s: set VP_NUM to the claimed number' % NUM)
    old, new = patch_bundle()
    write(GUARD, GUARD_SRC.replace('ROUNDNUM', NUM))
    base = os.environ.get('VP_BASE') or subprocess.check_output(['git', 'rev-parse', 'HEAD']).decode().strip()
    subprocess.check_call(['python3', 'scripts/mkpatch.py', '--declarations-only', 'package.json',
                           '/tmp/module-%s-storcard.py' % NUM, base,
                           'index.html', new, old, 'scripts/bundles.manifest',
                           GUARD, 'scripts/prep-%s.py' % NUM])
    # land.py refuses a plan that carries package.json without its base hash, because a stale copy of that file could
    # land unnoticed: it rewrites the version itself after the prep, so the declaration has to be here from the start.
    mod = '/tmp/module-%s-storcard.py' % NUM
    pkg_sha = subprocess.check_output(['git', 'show', '%s:package.json' % base]).decode()
    import hashlib as _h
    decl = 'BASEFILE_PKG = "package.json %s"' % _h.sha256(pkg_sha.encode('utf-8')).hexdigest()
    text = read(mod)
    if 'BASEFILE_PKG' not in text:
        lines = text.split('\n')
        for i, l in enumerate(lines):
            if l.startswith('BASEFILE_') or l.startswith('import '):
                continue
            lines.insert(i, decl)
            break
        write(mod, '\n'.join(lines))
    print('applied round %s: %s -> %s, guard %s' % (NUM, old, new, GUARD))
    print('base %s' % base)
    print('files index.html %s scripts/bundles.manifest package.json %s scripts/prep-%s.py' % (new, GUARD, NUM))
    print('delete %s' % old)
    print('patch /tmp/module-%s-storcard.py' % NUM)
