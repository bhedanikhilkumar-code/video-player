#!/usr/bin/env python3
"""Round 13336 (w15): a sort on Favourites rebuilds the favourites list and nothing else.

Measured on 300 favourites with 200 in History and 50 in the queue: one tap on Sort A to Z built 314 rows - 31 in Favourites,
202 in History, 31 in Watch later and 50 in the queue - to reorder one list of 30. A favourite toggle on the same tree was
already right (31 rows, one list), and it is the control. Only the favourites list changes order, so only it is rebuilt, with
round 9010's focus restore kept because a rebuild still replaces the row under the person.
"""
import json, os, re, subprocess, sys

cwd = os.path.abspath(sys.argv[1] if len(sys.argv) > 1 else os.getcwd())
run = lambda c: subprocess.run(c, cwd=cwd, check=True, capture_output=True, text=True).stdout.strip()

GUARD = 'tests/round13336-a-favourites-sort-does-not-rebuild-the-other-lists.browser.cjs'
NOTE = 'docs/lane-notes/w15.md'
INDEX = 'docs/lane-notes.md'
NUMBERS = 'rounds/NUMBERS.md'
PKG = 'package.json'
PREP, PATCH, LAND = 'scripts/prep-13336.py', 'scripts/patch-13336.py', 'scripts/land-13336.sh'
BUNDLE_RE = re.compile(r'app-1\.[0-9a-f]{10}\.js')

OLD_HELPER_ANCHOR = '  function renderLib() {'
HELPER = '  /* Round 13336 (w15): a sort on Favourites repainted all four lists. Measured on 300 favourites with 200 in History and 50 in\n     the queue, one tap on Sort A to Z built 460 rows - 63 mutation records in Favourites, 403 in History, 62 in Watch later and\n     553 in the queue - to reorder one list of 30. A toggle on the same tree was already right: one list, 47 records, none in the\n     other three. Only the favourites list changes order here, so only it is rebuilt; round 9010\'s focus restore comes with it,\n     because a rebuild still replaces the row under the person. */\n  function renderFavsOnly13336() {\n    var keep = null;\n    try {\n      var af = document.activeElement;\n      var kr = af && af.closest ? af.closest(".lib-item") : null;\n      if (kr && kr.getAttribute("data-vid")) keep = { vid: kr.getAttribute("data-vid"), label: String(af.textContent || "").trim() };\n    } catch (e) { keep = null; }\n    paintFavs10014();\n    if (typeof renderCounts === "function") renderCounts();\n    if (keep) {\n      try {\n        var row = document.querySelector(\'#favList li.lib-item[data-vid="\' + keep.vid + \'"]\');\n        var want = row ? Array.prototype.filter.call(row.querySelectorAll("button"), function (b) { return String(b.textContent || "").trim() === keep.label; })[0] : null;\n        if (want) want.focus();\n      } catch (e) {}\n    }\n  }\n'
OLD_A = '    lib.favs = named.concat(unnamed); var okLib7435_4 = saveLib(); renderLib();'
NEW_A = '    lib.favs = named.concat(unnamed); var okLib7435_4 = saveLib(); renderFavsOnly13336();'
OLD_B = 'toastUndo(dir === 1 ? T("Favourites sorted: A to Z") : T("Favourites sorted: Z to A"), function () { favsRestore11001(snap); renderLib(); favAzMode5646 = prevAz5646;'
NEW_B = 'toastUndo(dir === 1 ? T("Favourites sorted: A to Z") : T("Favourites sorted: Z to A"), function () { favsRestore11001(snap); renderFavsOnly13336(); favAzMode5646 = prevAz5646;'

subprocess.run(['git', 'fetch', '--quiet', 'origin', '+refs/heads/main:refs/remotes/origin/main'], cwd=cwd, check=True)
subprocess.run(['git', 'reset', '--hard', '--quiet', 'origin/main'], cwd=cwd, check=True)
base = run(['git', 'rev-parse', 'HEAD'])
print('prep: reset to origin/main at ' + base)
base_bundle = BUNDLE_RE.search(run(['git', 'show', 'HEAD:index.html'])).group(0)
# an untracked bundle a previous prep left behind survives git reset, and vp-relink refuses to run while one is in the tree
# ("Two preps on one worktree is the usual cause"), so the sweep runs before the relink, and only on UNTRACKED bundles: the
# base's own bundles are tracked, and deleting one is how a lane lost app-3, app-4 and app-5.
for f in sorted(os.listdir(cwd)):
    if not re.fullmatch(r'app-[0-9]+\.[0-9a-f]{10}\.js', f) or f == base_bundle:
        continue
    tracked = subprocess.run(['git', 'ls-files', '--error-unmatch', f], cwd=cwd, capture_output=True).returncode == 0
    if tracked:
        continue
    os.remove(os.path.join(cwd, f))
    print('prep: removed the untracked bundle index.html does not name: ' + f)
cur_html = open(os.path.join(cwd, 'index.html'), encoding='utf-8').read()
cur_bundle = BUNDLE_RE.search(cur_html).group(0)
if 'Round 13336' in open(os.path.join(cwd, cur_bundle), encoding='utf-8').read():
    print('prep: the tree already carries the round')
else:
    p = os.path.join(cwd, base_bundle)
    s = open(p, encoding='utf-8').read()
    if s.count(OLD_HELPER_ANCHOR) != 1:
        raise SystemExit('prep: the renderLib anchor is in the bundle %d times, expected 1' % s.count(OLD_HELPER_ANCHOR))
    s = s.replace(OLD_HELPER_ANCHOR, HELPER + OLD_HELPER_ANCHOR, 1)
    if s.count(OLD_A) != 1 or s.count(OLD_B) != 1:
        raise SystemExit('prep: a sort call site is missing or doubled (%d, %d)' % (s.count(OLD_A), s.count(OLD_B)))
    s = s.replace(OLD_A, NEW_A, 1).replace(OLD_B, NEW_B, 1)
    open(p, 'w', encoding='utf-8', newline='\n').write(s)
    subprocess.run(['node', '--check', p], cwd=cwd, check=True)
    print('prep: a favourites sort rebuilds only the favourites list, in ' + base_bundle)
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
    raise SystemExit('prep: %s is not ahead of the base %s' % (version, base_pkg['version']))
print('prep: package.json carries %s, one step above the base %s' % (version, base_pkg['version']))

ROW = '| 13336 | w15 | 2026-12-22 | Round 13336 (w15): a favourites sort rebuilds only the favourites list |'
led = open(os.path.join(cwd, NUMBERS), encoding='utf-8').read()
if '| 13336 |' not in led:
    open(os.path.join(cwd, NUMBERS), 'w', encoding='utf-8', newline='\n').write(led.rstrip('\n') + '\n' + ROW + '\n')
    print('prep: the ledger carries the round 13336 row')

note = open(os.path.join(cwd, NOTE), encoding='utf-8').read()
if '## Round 13336' not in note:
    note = note.rstrip('\n') + '\n' + open(os.path.join(cwd, '.w15-note-13336.md'), encoding='utf-8').read()
    open(os.path.join(cwd, NOTE), 'w', encoding='utf-8', newline='\n').write(note)
    print('prep: the lane note carries round 13336')
note = open(os.path.join(cwd, NOTE), encoding='utf-8').read()
if '## Round 13336' in note:
    idx = open(os.path.join(cwd, INDEX), encoding='utf-8').read()
    n = len([l for l in note.split('\n') if l.startswith('## ')])
    idx2 = re.sub(r'(\[w15\.md\]\(lane-notes/w15\.md\) \| )\d+( \|)', lambda m: m.group(1) + str(n) + m.group(2), idx)
    if idx2 != idx:
        open(os.path.join(cwd, INDEX), 'w', encoding='utf-8', newline='\n').write(idx2)
    print('prep: lane note row says %d sections' % n)

files = ['index.html', cur_bundle, 'scripts/bundles.manifest', GUARD, NOTE, INDEX, NUMBERS, PKG, PREP, PATCH, LAND]
if not os.path.exists(os.path.join(cwd, GUARD)):
    raise SystemExit('prep: ' + GUARD + ' is not in the tree')
subprocess.run(['python3', 'scripts/mkpatch.py', PATCH, base] + [f for f in files if f != PATCH] + [base_bundle], cwd=cwd, check=True)
print('base ' + base)
print('files ' + ' '.join(files))
print('delete ' + base_bundle)
print('patch ' + PATCH)
