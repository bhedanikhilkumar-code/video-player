#!/usr/bin/env python3
"""Round 16974 (w2): the own-subtitle row names an .lrc line it could not time."""
import hashlib, io, os, re, subprocess, sys
ROOT = os.path.abspath(os.environ.get('VP_REPO') or os.getcwd())
N = os.environ.get('VP_ROUND_NUMBER') or '16974'
PREP = 'scripts/prep-module-16974.py'
GUARD = 'tests/round16957-a-lyric-line-with-no-timing-is-named.browser.cjs'
GUARD_SRC = '/tmp/guard16957.cjs'
OLD = """        parse.dropped9229 = { back: 0, zero: 0, blank: 0, noTime: 0, badTime: 0, trunc: false };
        return cuesL975.slice(0, 6000);"""
NEW = """        // Round %s (w2): the LRC reader hands back the lines it could time and says nothing about the rest, so a
        // lyric line with no stamp vanished and the row counted the survivors. Measured with a three-line .lrc holding
        // one untimed line: the row read "Subtitles loaded: mixed.lrc (2 lines)" and said nothing about the third. The
        // .srt/.vtt path has counted this since round 9678 in the same words; this path now counts it too.
        var lrcNoTime%s = 0, lrcNoText%s = 0;
        text.split(/\\r?\\n/).forEach(function (row) {
          var t = row.trim();
          if (!t || /^\\[[a-z]+:/i.test(t)) return;            // a blank row, or a tag like [ar:] and [offset:]
          var m = /^\\s*((?:\\[\\d+:\\d+(?:[.:]\\d+)?\\]\\s*)+)(.*)$/.exec(row);
          if (!m) { lrcNoTime%s++; return; }
          if (!m[2].trim()) lrcNoText%s++;
        });
        parse.dropped9229 = { back: 0, zero: 0, blank: lrcNoText%s, noTime: lrcNoTime%s, badTime: 0, trunc: cuesL975.length > 6000 };
        return cuesL975.slice(0, 6000);""" % ((N,) + (N, N, N, N, N, N))
def run(a, check=True):
    return subprocess.run(a, cwd=ROOT, capture_output=True, text=True, check=check).stdout
base = os.environ.get('VP_BASE') or run(['git', 'rev-parse', 'HEAD']).strip()
named = re.findall(r'app-5\.[0-9a-f]{10}\.js', run(['git', 'show', base + ':index.html']))
if len(named) != 1:
    sys.exit('prep: the base page names %d app-5 bundles' % len(named))
base5 = named[0]
io.open(os.path.join(ROOT, 'index.html'), 'w', encoding='utf-8', newline='').write(run(['git', 'show', base + ':index.html']))
io.open(os.path.join(ROOT, 'scripts/bundles.manifest'), 'w', encoding='utf-8', newline='').write(run(['git', 'show', base + ':scripts/bundles.manifest']))
for f in sorted(os.listdir(ROOT)):
    if re.fullmatch(r'app-5\.[0-9a-f]{10}\.js', f) and f != base5:
        os.remove(os.path.join(ROOT, f)); print('prep: swept a leftover bundle ' + f)
s = run(['git', 'show', base + ':' + base5])
if 'Round %s (w2)' % N in s:
    cur = base5
    print('prep: the tree already carries the change')
else:
    if s.count(OLD) != 1:
        sys.exit('prep: the LRC site matches %d times' % s.count(OLD))
    raw = s.replace(OLD, NEW, 1).encode('utf-8')
    new = 'app-5.%s.js' % hashlib.sha1(raw).hexdigest()[:10]
    open(os.path.join(ROOT, new), 'wb').write(raw)
    if new != base5 and os.path.exists(os.path.join(ROOT, base5)):
        os.remove(os.path.join(ROOT, base5))
    _h = io.open(os.path.join(ROOT, 'index.html'), encoding='utf-8').read().replace(base5, new)
    with io.open(os.path.join(ROOT, 'index.html'), 'w', encoding='utf-8', newline='') as _fh: _fh.write(_h)
    _m = io.open(os.path.join(ROOT, 'scripts/bundles.manifest'), encoding='utf-8').read().replace(base5, new)
    with io.open(os.path.join(ROOT, 'scripts/bundles.manifest'), 'w', encoding='utf-8', newline='') as _fm: _fm.write(_m)
    subprocess.run(['node', '--check', os.path.join(ROOT, new)], cwd=ROOT, check=True)
    cur = new
    print('prep: an .lrc line with no timing is named (%s -> %s)' % (base5, cur))
with io.open(os.path.join(ROOT, GUARD), 'w', encoding='utf-8', newline=chr(10)) as fh:
    fh.write(io.open(GUARD_SRC, encoding='utf-8').read())
_self = os.path.abspath(__file__); _dst = os.path.join(ROOT, PREP)
if _self != _dst:
    io.open(_dst, 'w', encoding='utf-8', newline=chr(10)).write(io.open(_self, encoding='utf-8').read())
FILES = ['index.html', cur, 'scripts/bundles.manifest', GUARD, 'package.json', PREP]
module = '/tmp/patch-module-%s.py' % N
subprocess.run(['python3', 'scripts/mkpatch.py', module, base] + FILES + [base5], cwd=ROOT, check=True)
subprocess.run(['rm', '-rf', os.path.join(ROOT, 'tests/fixtures/__pycache__')], check=False)
subprocess.run(['chmod', '-R', 'a-w', os.path.join(ROOT, 'tests/fixtures')], check=False)
print('base ' + base)
print('files ' + ' '.join(FILES))
print('delete ' + base5)
print('patch ' + module)
