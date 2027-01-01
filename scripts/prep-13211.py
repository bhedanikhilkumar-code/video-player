#!/usr/bin/env python3
"""Round 13211 (w15): re-apply the sort-row registration fix onto the tree it is given, and print land.py's --prep plan.

Two favourites sort chips (rate323, plays5655) registered themselves inside their own paint, and the row repaints every chip
it knows - so every sort doubled the registry. Measured on the tip: one click of the view-sort chip took 32 ms and the
eighteenth 461 ms and climbing; paints per click 7, 11, 19, 35, 67, 131, 259, 515; the post-GC heap 14.7 MB after five
sorts, 16.5 after ten, 28.8 after fifteen and 417 MB after twenty. Registered once at setup, the same session holds at
14.6 / 16.3 / 16.6 / 16.4 MB and every click paints the same five chips.
"""
import json, os, re, subprocess, sys

cwd = os.path.abspath(sys.argv[1] if len(sys.argv) > 1 else os.getcwd())
run = lambda c: subprocess.run(c, cwd=cwd, check=True, capture_output=True, text=True).stdout.strip()

GUARD = 'tests/round13211-the-sort-row-does-not-register-a-chip-per-repaint.browser.cjs'
NOTE = 'docs/lane-notes/w15.md'
INDEX = 'docs/lane-notes.md'
NUMBERS = 'rounds/NUMBERS.md'
PKG = 'package.json'
PREP, PATCH, LAND = 'scripts/prep-13211.py', 'scripts/patch-13211.py', 'scripts/land-13211.sh'
BUNDLE_RE = re.compile(r'app-1\.[0-9a-f]{10}\.js')

RATE_OLD = '''      btn.setAttribute("aria-label", T("Sort favourites by rating"));
      favSortChips8972.push({ id: "rate323", btn: btn, paint: paint, get: function () { return favRate5655; }, set: function (v) { favRate5655 = v; favDirSet5655("rate", v); } });
    }
    (window.__relang = window.__relang || []).push(paint); paint();'''
RATE_NEW = '''      btn.setAttribute("aria-label", T("Sort favourites by rating"));
    }
    // Round 13211 (w15): this chip registered itself inside its own paint, and every repaint of the row registers it again.
    // The row repaints every chip it knows, so the registry doubled on every sort: measured on the tip, one click of the
    // view-sort chip took 32 ms and the eighteenth took 461 ms and climbing, with the post-GC heap going 14.7 MB at five
    // sorts, 16.5 at ten, 28.8 at fifteen and 417 MB at twenty. Registered once, here, where the other two chips do it.
    favSortChips8972.push({ id: "rate323", btn: btn, paint: paint, get: function () { return favRate5655; }, set: function (v) { favRate5655 = v; favDirSet5655("rate", v); } });
    (window.__relang = window.__relang || []).push(paint); paint();'''

PLAYS_OLD = '''      btn.setAttribute("aria-label", T("Sort favourites by play count"));
      favSortChips8972.push({ id: "plays5655", btn: btn, paint: paint, get: function () { return favPlays5655; }, set: function (v) { favPlays5655 = v; favDirSet5655("plays", v); } });
    }
    (window.__relang = window.__relang || []).push(paint); paint();'''
PLAYS_NEW = '''      btn.setAttribute("aria-label", T("Sort favourites by play count"));
    }
    // Round 13211 (w15): same shape as the rating chip - the registration belongs to setup, not to every repaint.
    favSortChips8972.push({ id: "plays5655", btn: btn, paint: paint, get: function () { return favPlays5655; }, set: function (v) { favPlays5655 = v; favDirSet5655("plays", v); } });
    (window.__relang = window.__relang || []).push(paint); paint();'''

base = run(['git', 'rev-parse', 'HEAD'])
base_bundle = BUNDLE_RE.search(run(['git', 'show', 'HEAD:index.html'])).group(0)
cur_html = open(os.path.join(cwd, 'index.html'), encoding='utf-8').read()
cur_bundle = BUNDLE_RE.search(cur_html).group(0)

# Every bundle index.html does not name is either the base's (which this round deletes) or a leftover from an earlier prep,
# and check-bundles refuses the second. Done unconditionally, before the prepared check, because a tree that already carries
# the fix used to skip this and keep the leftover.
for f in sorted(os.listdir(cwd)):
    if BUNDLE_RE.fullmatch(f) and f != cur_bundle:
        os.remove(os.path.join(cwd, f))
        print('prep: removed the bundle index.html does not name: ' + f)

prepared = (cur_bundle != base_bundle and os.path.exists(os.path.join(cwd, cur_bundle))
            and 'Round 13211' in open(os.path.join(cwd, cur_bundle), encoding='utf-8').read())
if prepared:
    print('prep: the tree already carries the fix (%s -> %s)' % (base_bundle, cur_bundle))
else:
    p = os.path.join(cwd, base_bundle)
    s = open(p, encoding='utf-8').read()
    for old, new, what in ((RATE_OLD, RATE_NEW, 'rating'), (PLAYS_OLD, PLAYS_NEW, 'plays')):
        if s.count(old) != 1:
            raise SystemExit('prep: the %s chip anchor is in %s %d times, expected 1' % (what, base_bundle, s.count(old)))
        s = s.replace(old, new, 1)
    open(p, 'w', encoding='utf-8', newline='\n').write(s)
    subprocess.run(['node', '--check', p], cwd=cwd, check=True)
    print('prep: both chips register once in ' + base_bundle)
    for f in sorted(os.listdir(cwd)):
        if BUNDLE_RE.fullmatch(f) and f != base_bundle:
            os.remove(os.path.join(cwd, f))
            print('prep: removed the bundle index.html does not name: ' + f)
    subprocess.run(['node', 'scripts/vp-relink.cjs', base_bundle], cwd=cwd, check=True, capture_output=True)
    cur_bundle = BUNDLE_RE.search(open(os.path.join(cwd, 'index.html'), encoding='utf-8').read()).group(0)

# The version is derived HERE, from the base this prep is applied to, and only after land.py has taken the lock and run this
# prep - which is what keeps two lanes off the same base from writing the same number. One step above the base, rolling over
# after .9, and the round refuses rather than writing anything that is not strictly ahead of the base it is landing on.
base_pkg = json.loads(run(['git', 'show', 'HEAD:package.json']))
major, minor, _patch = (int(x) for x in re.findall(r'\d+', base_pkg['version'])[:3])
version = '%d.0.0' % (major + 1) if minor >= 9 else '%d.%d.0' % (major, minor + 1)
pkg_text = open(os.path.join(cwd, PKG), encoding='utf-8').read()
if '"version": "%s"' % version not in pkg_text:
    pkg_text = re.sub(r'("version":\s*")[^"]*(")', lambda m: m.group(1) + version + m.group(2), pkg_text, count=1)
    json.loads(pkg_text)
    open(os.path.join(cwd, PKG), 'w', encoding='utf-8', newline='\n').write(pkg_text)
key = lambda v: tuple(int(x) for x in re.findall(r'\d+', v)[:3])
if key(version) <= key(base_pkg['version']):
    raise SystemExit('prep: %s is not ahead of the base %s - refusing rather than writing a version backwards' % (version, base_pkg['version']))
if json.loads(open(os.path.join(cwd, PKG), encoding='utf-8').read())['version'] != version:
    raise SystemExit('prep: package.json does not read the version this prep wrote')
print('prep: package.json carries %s, one step above the base %s' % (version, base_pkg['version']))

ROW = '| 13211 | w15 | 2026-12-22 | Round 13211 (w15): the sort row registers a chip once, not on every repaint |'
led = open(os.path.join(cwd, NUMBERS), encoding='utf-8').read()
if '| 13211 |' not in led:
    open(os.path.join(cwd, NUMBERS), 'w', encoding='utf-8', newline='\n').write(led.rstrip('\n') + '\n' + ROW + '\n')
    print('prep: the ledger carries the round 13211 row')

note = open(os.path.join(cwd, NOTE), encoding='utf-8').read()
if '## Round 13211' not in note:
    note = note.rstrip('\n') + '\n' + open(os.path.join(cwd, '.w15-note-13211.md'), encoding='utf-8').read()
    open(os.path.join(cwd, NOTE), 'w', encoding='utf-8', newline='\n').write(note)
    print('prep: the lane note carries round 13211')
note = open(os.path.join(cwd, NOTE), encoding='utf-8').read()
if '## Round 13211' in note:
    idx = open(os.path.join(cwd, INDEX), encoding='utf-8').read()
    n = len([l for l in note.split('\n') if l.startswith('## ')])
    idx2 = re.sub(r'(\[w15\.md\]\(lane-notes/w15\.md\) \| )\d+( \|)', lambda m: m.group(1) + str(n) + m.group(2), idx)
    if idx2 != idx:
        open(os.path.join(cwd, INDEX), 'w', encoding='utf-8', newline='\n').write(idx2)
    print('prep: lane note row says %d sections' % n)

files = ['index.html', cur_bundle, 'scripts/bundles.manifest', NOTE, INDEX, NUMBERS, PKG, PREP, PATCH, LAND, GUARD]
if not os.path.exists(os.path.join(cwd, GUARD)):
    raise SystemExit('prep: ' + GUARD + ' is not in the tree, so the round would land without its guard')
subprocess.run(['python3', 'scripts/mkpatch.py', PATCH, base] + files + [base_bundle], cwd=cwd, check=True)
print('base ' + base)
print('files ' + ' '.join(files))
print('delete ' + base_bundle)
print('patch ' + PATCH)
