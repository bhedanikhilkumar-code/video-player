#!/usr/bin/env python3
"""Round 13375 (w15): a Watch later sort repaints only the Watch later list.

A sort on Watch later repainted all four lists: measured on 300 favourites with 200 rows in History, 40 in Watch later and 50
in the queue, one tap built 31 rows in Favourites, 202 in History, 31 in Watch later and 50 in the queue. It could not be
narrowed the way 13336 and 13355 narrowed the favourites chips, because paintLater11358(markUpTo) needs the "Mark watched up
to here" builder, which lived inside renderLib. The builder uses nothing local to renderLib, so it moves to module level
unchanged, and a Watch later paint helper can exist. The helper deliberately does not run renderLib's body: that body repairs
state and its side effects schedule a full repaint 252 ms later - measured, which is what made the renderLib-narrowing attempt
fail its guard. After: both Watch later chips build 31 rows in Watch later and 0 in the other three over a 2.5 s window.
"""
import json, os, re, subprocess, sys

cwd = os.path.abspath(sys.argv[1] if len(sys.argv) > 1 else os.getcwd())
run = lambda c: subprocess.run(c, cwd=cwd, check=True, capture_output=True, text=True).stdout.strip()

GUARD = 'tests/round13375-a-watch-later-sort-repaints-only-its-own-list.browser.cjs'
NOTE = 'docs/lane-notes/w15.md'
INDEX = 'docs/lane-notes.md'
NUMBERS = 'rounds/NUMBERS.md'
PKG = 'package.json'
PREP, PATCH, LAND = 'scripts/prep-13375.py', 'scripts/patch-13375.py', 'scripts/land-13375.sh'
BUNDLE_RE = re.compile(r'app-1\.[0-9a-f]{10}\.js')

HELPER = '  /* Round 13375 (w15): a sort on Watch later repainted all four lists - 31 rows in Favourites, 202 in History, 31 in Watch\n     later and 50 in the queue - the same waste 13336 and 13355 removed from the favourites chips. It could not be fixed the\n     same way because paintLater11358(markUpTo) needs the "Mark watched up to here" builder, which lived inside renderLib; the\n     builder is at module level now, so this helper can paint the one list that changed, with the focus restore a rebuild needs.\n     It deliberately does not run renderLib\'s body: that body repairs state (snooze wake, search apply, the dirty flag) and its\n     side effects schedule a full repaint 252 ms later, which is what made the renderLib-narrowing attempt fail its guard. */\n  function renderLaterOnly13375() {\n    var keep = null;\n    try {\n      var af = document.activeElement;\n      var kr = af && af.closest ? af.closest(".lib-item") : null;\n      if (kr && kr.getAttribute("data-vid")) keep = { vid: kr.getAttribute("data-vid"), label: String(af.textContent || "").trim() };\n    } catch (e) { keep = null; }\n    paintLater11358(markUpToAction473);\n    markUpLater11359 = markUpToAction473;\n    if (typeof renderCounts === "function") renderCounts();\n    if (keep) {\n      try {\n        var row = document.querySelector(\'#laterList li.lib-item[data-vid="\' + keep.vid + \'"]\');\n        var want = row ? Array.prototype.filter.call(row.querySelectorAll("button"), function (b) { return String(b.textContent || "").trim() === keep.label; })[0] : null;\n        if (want) want.focus();\n      } catch (e) {}\n    }\n  }\n'
OLD_A = '    lib.later = named.concat(unnamed); var okLib7435_3 = saveLib(); renderLib();'
NEW_A = '    lib.later = named.concat(unnamed); var okLib7435_3 = saveLib(); renderLaterOnly13375();'
OLD_B = 'toastUndo(dir === 1 ? T("Watch later sorted: A to Z") : T("Watch later sorted: Z to A"), function () { laterRestore11000(snap); renderLib(); laterAzMode5646 = prevAzL5646;'
NEW_B = 'toastUndo(dir === 1 ? T("Watch later sorted: A to Z") : T("Watch later sorted: Z to A"), function () { laterRestore11000(snap); renderLaterOnly13375(); laterAzMode5646 = prevAzL5646;'
OLD_C = '"Need at least 2 videos with known lengths in Watch later to sort.");'
NEW_C = '"Need at least 2 videos with known lengths in Watch later to sort.", function () { renderLaterOnly13375(); });'

subprocess.run(['git', 'fetch', '--quiet', 'origin', '+refs/heads/main:refs/remotes/origin/main'], cwd=cwd, check=True)
subprocess.run(['git', 'reset', '--hard', '--quiet', 'origin/main'], cwd=cwd, check=True)
base = run(['git', 'rev-parse', 'HEAD'])
print('prep: reset to origin/main at ' + base)
base_bundle = BUNDLE_RE.search(run(['git', 'show', 'HEAD:index.html'])).group(0)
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
if 'Round 13375' in open(os.path.join(cwd, cur_bundle), encoding='utf-8').read():
    print('prep: the tree already carries the round')
else:
    p = os.path.join(cwd, base_bundle)
    s = open(p, encoding='utf-8').read()
    # the builder leaves renderLib for module level, unchanged apart from its indentation
    i = s.index('    function markUpToAction473(scope) {')
    j = s.index('\n    }\n', i) + len('\n    }\n')
    block = s[i:j]
    lines = block.split('\n')
    out = []
    for idx, ln in enumerate(lines):
        if idx == 0:
            out.append('  function markUpToAction473(scope) {')
            continue
        out.append(ln[2:] if ln.startswith('    ') else ln)
    moved = '\n'.join(out)
    s = s[:i] + s[j:]
    anchor = '  function renderLib() {'
    if s.count(anchor) != 1:
        raise SystemExit('prep: the renderLib anchor is in the bundle %d times, expected 1' % s.count(anchor))
    s = s.replace(anchor, moved + '\n' + HELPER + anchor, 1)
    for old, new, what in ((OLD_A, NEW_A, 'the A to Z sort'), (OLD_B, NEW_B, 'the A to Z undo'), (OLD_C, NEW_C, 'the length sort')):
        if s.count(old) != 1:
            raise SystemExit('prep: %s anchor is in the bundle %d times, expected 1' % (what, s.count(old)))
        s = s.replace(old, new, 1)
    open(p, 'w', encoding='utf-8', newline='\n').write(s)
    subprocess.run(['node', '--check', p], cwd=cwd, check=True)
    print('prep: a Watch later sort repaints only its own list, in ' + base_bundle)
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

ROW = '| 13375 | w15 | 2026-12-22 | Round 13375 (w15): a Watch later sort repaints only its own list |'
led = open(os.path.join(cwd, NUMBERS), encoding='utf-8').read()
if '| 13375 |' not in led:
    open(os.path.join(cwd, NUMBERS), 'w', encoding='utf-8', newline='\n').write(led.rstrip('\n') + '\n' + ROW + '\n')
    print('prep: the ledger carries the round 13375 row')

note = open(os.path.join(cwd, NOTE), encoding='utf-8').read()
if '## Round 13375' not in note:
    note = note.rstrip('\n') + '\n' + open(os.path.join(cwd, '.w15-note-13375.md'), encoding='utf-8').read()
    open(os.path.join(cwd, NOTE), 'w', encoding='utf-8', newline='\n').write(note)
    print('prep: the lane note carries round 13375')
note = open(os.path.join(cwd, NOTE), encoding='utf-8').read()
if '## Round 13375' in note:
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
