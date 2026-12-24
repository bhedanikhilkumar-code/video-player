#!/usr/bin/env python3
"""Round 13238 (w15): re-apply the history-row save fix onto the tree it is given, and print land.py's --prep plan.

A history row's Save chip changes that row and nothing else, and its handler repainted the whole history list: one tap
rebuilt 123 rows at 120 rows of history and 403 at 400, the tap cost 160 ms at 120 and 220 at 400 (so it followed the list),
and the repaint replaced the list's day grouping with a flat list (1 day header before the tap, 0 after). The chip is now
repainted in place, by the row's own data-vid, and the list is left as it was: 3 nodes changed, 139 ms at 120 rows and 145 at
400, the day header still there.
"""
import json, os, re, subprocess, sys

cwd = os.path.abspath(sys.argv[1] if len(sys.argv) > 1 else os.getcwd())
run = lambda c: subprocess.run(c, cwd=cwd, check=True, capture_output=True, text=True).stdout.strip()

GUARD = 'tests/round13238-a-history-save-repaints-the-row-not-the-list.browser.cjs'
NOTE = 'docs/lane-notes/w15.md'
INDEX = 'docs/lane-notes.md'
NUMBERS = 'rounds/NUMBERS.md'
PKG = 'package.json'
PREP, PATCH, LAND = 'scripts/prep-13238.py', 'scripts/patch-13238.py', 'scripts/land-13238.sh'
BUNDLE_RE = re.compile(r'app-1\.[0-9a-f]{10}\.js')

HANDLER_OLD = '''    fillList(histList, histView(), histEmptyMsg5607(), function (item) { return favRowById12510()[item.id] ? T("★ Saved") : T("☆ Save"); }, function (item) { if (findIn(lib.favs, item.id) < 0) toggleFav(item.id, paintHistAndFavs11372); },'''
HANDLER_NEW = '''    fillList(histList, histView(), histEmptyMsg5607(), function (item) { return favRowById12510()[item.id] ? T("★ Saved") : T("☆ Save"); }, function (item) { if (findIn(lib.favs, item.id) < 0) toggleFav(item.id, function () { paintFavs10014(); if (!(window.__vpHistRow13238 && window.__vpHistRow13238(item.id))) paintHistAndFavs11372(); }); },'''

ANCHOR = '''    paintHistAndFavs11372 = function () { paintFavs10014(); paintHist11358(markUpHist11372); };'''
HELPER = '''    /* Round 13238 (w15): a history row's Save chip changes that row and nothing else, and its handler repainted the whole
       history list - one tap rebuilt 123 rows at 120 rows of history and 403 at 400, the tap cost 160 ms at 120 and 220 at
       400, and the repaint replaced the list's day grouping with a flat list (one day header before the tap, none after).
       The row is found by its own data-vid and its chip repainted in place with the same words the list's actionLabel gives
       it. On window because the history list is built in an earlier block than this one, and a helper it cannot see is a
       page error, measured. */
    window.__vpHistRow13238 = function (id) {
      var row = histList && histList.querySelector('li[data-vid="' + id + '"]');
      if (!row) return false;
      var act = row.querySelector("button.lib-act");
      if (!act) return false;
      var lab = favRowById12510()[id] ? T("★ Saved") : T("☆ Save");
      act.textContent = lab;
      act.setAttribute("aria-label", lab + ": " + (customName480(id) || titleFor(id) || id));
      return true;
    };
'''

# The prep fetches and resets FIRST, so the base it prints is the base it applied to: land.py adopts that base, and a base
# that moves while the gate runs stops being a conflict - the re-apply inside the lock lands on whatever main is then. The
# reset goes before the fix, never after, or the round is applied twice.
subprocess.run(['git', 'fetch', '--quiet', 'origin', '+refs/heads/main:refs/remotes/origin/main'], cwd=cwd, check=True)
subprocess.run(['git', 'reset', '--hard', '--quiet', 'origin/main'], cwd=cwd, check=True)
base = run(['git', 'rev-parse', 'HEAD'])
print('prep: reset to origin/main at ' + base)
base_bundle = BUNDLE_RE.search(run(['git', 'show', 'HEAD:index.html'])).group(0)
cur_html = open(os.path.join(cwd, 'index.html'), encoding='utf-8').read()
cur_bundle = BUNDLE_RE.search(cur_html).group(0)

# Any app-*.js the base does not name is a leftover from an earlier prep, whatever lane made it, and an untracked one
# survives git reset - so the next round's gate refuses the tree with "is in the tree and index.html does not name it".
named = set(re.findall(r'app-\d+\.[0-9a-f]{10}\.js', cur_html))
for f in sorted(os.listdir(cwd)):
    if not re.fullmatch(r'app-\d+\.[0-9a-f]{10}\.js', f) or f in named:
        continue
    # only an UNTRACKED leftover is ours to delete: the base's own bundles are tracked, and deleting one is how a lane lost
    # app-3, app-4 and app-5 and had check-bundles report all three missing.
    tracked = subprocess.run(['git', 'ls-files', '--error-unmatch', f], cwd=cwd, capture_output=True).returncode == 0
    if tracked:
        continue
    os.remove(os.path.join(cwd, f))
    print('prep: removed the untracked bundle index.html does not name: ' + f)

prepared = (cur_bundle != base_bundle and os.path.exists(os.path.join(cwd, cur_bundle))
            and 'Round 13238' in open(os.path.join(cwd, cur_bundle), encoding='utf-8').read())
if prepared:
    print('prep: the tree already carries the fix (%s -> %s)' % (base_bundle, cur_bundle))
else:
    p = os.path.join(cwd, base_bundle)
    s = open(p, encoding='utf-8').read()
    for old, new, what in ((HANDLER_OLD, HANDLER_NEW, 'history save handler'), (ANCHOR, HELPER + ANCHOR, 'paintHistAndFavs11372')):
        if s.count(old) != 1:
            raise SystemExit('prep: the %s anchor is in %s %d times, expected 1' % (what, base_bundle, s.count(old)))
        s = s.replace(old, new, 1)
    open(p, 'w', encoding='utf-8', newline='\n').write(s)
    subprocess.run(['node', '--check', p], cwd=cwd, check=True)
    print('prep: the history save repaints the row in ' + base_bundle)
    subprocess.run(['node', 'scripts/vp-relink.cjs', base_bundle], cwd=cwd, check=True, capture_output=True)
    cur_bundle = BUNDLE_RE.search(open(os.path.join(cwd, 'index.html'), encoding='utf-8').read()).group(0)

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

ROW = '| 13238 | w15 | 2026-12-22 | Round 13238 (w15): a history save repaints the row, not the list |'
led = open(os.path.join(cwd, NUMBERS), encoding='utf-8').read()
if '| 13238 |' not in led:
    open(os.path.join(cwd, NUMBERS), 'w', encoding='utf-8', newline='\n').write(led.rstrip('\n') + '\n' + ROW + '\n')
    print('prep: the ledger carries the round 13238 row')

note = open(os.path.join(cwd, NOTE), encoding='utf-8').read()
if '## Round 13238' not in note:
    note = note.rstrip('\n') + '\n' + open(os.path.join(cwd, '.w15-note-13238.md'), encoding='utf-8').read()
    open(os.path.join(cwd, NOTE), 'w', encoding='utf-8', newline='\n').write(note)
    print('prep: the lane note carries round 13238')
note = open(os.path.join(cwd, NOTE), encoding='utf-8').read()
if '## Round 13238' in note:
    idx = open(os.path.join(cwd, INDEX), encoding='utf-8').read()
    n = len([l for l in note.split('\n') if l.startswith('## ')])
    idx2 = re.sub(r'(\[w15\.md\]\(lane-notes/w15\.md\) \| )\d+( \|)', lambda m: m.group(1) + str(n) + m.group(2), idx)
    if idx2 != idx:
        open(os.path.join(cwd, INDEX), 'w', encoding='utf-8', newline='\n').write(idx2)
    print('prep: lane note row says %d sections' % n)

files = ['index.html', cur_bundle, 'scripts/bundles.manifest', NOTE, INDEX, NUMBERS, PKG, PREP, PATCH, LAND, GUARD]
if not os.path.exists(os.path.join(cwd, GUARD)):
    raise SystemExit('prep: ' + GUARD + ' is not in the tree, so the round would land without its guard')
# The module does not declare itself: a file whose declared hash is its own hash is never stable, and mkpatch gave it a body
# the second time round, so each run embedded the previous module - measured, 2.0 MB then 4.7 MB on two runs of one prep.
subprocess.run(['python3', 'scripts/mkpatch.py', PATCH, base] + [f for f in files if f != PATCH] + [base_bundle], cwd=cwd, check=True)
print('base ' + base)
print('files ' + ' '.join(files))
print('delete ' + base_bundle)
print('patch ' + PATCH)
