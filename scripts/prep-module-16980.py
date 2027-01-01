#!/usr/bin/env python3
"""Round 16980 (w2): the subtitle-file row names an .lrc line it could not time."""
import hashlib, io, os, re, subprocess, sys
ROOT = os.path.abspath(os.environ.get('VP_REPO') or os.getcwd())
N = os.environ.get('VP_ROUND_NUMBER') or '16980'
PREP = 'scripts/prep-module-16980.py'
GUARD = 'tests/round16978-the-track-row-names-a-lyric-line-with-no-timing.browser.cjs'
GUARD_SRC = '/tmp/guard16978.cjs'
def run(a, check=True):
    return subprocess.run(a, cwd=ROOT, capture_output=True, text=True, check=check).stdout
base = os.environ.get('VP_BASE') or run(['git', 'rev-parse', 'HEAD']).strip()
named = re.findall(r'app-3\.[0-9a-f]{10}\.js', run(['git', 'show', base + ':index.html']))
if len(named) != 1:
    sys.exit('prep: the base page names %d app-3 bundles' % len(named))
base3 = named[0]
io.open(os.path.join(ROOT, 'index.html'), 'w', encoding='utf-8', newline='').write(run(['git', 'show', base + ':index.html']))
io.open(os.path.join(ROOT, 'scripts/bundles.manifest'), 'w', encoding='utf-8', newline='').write(run(['git', 'show', base + ':scripts/bundles.manifest']))
for f in sorted(os.listdir(ROOT)):
    if re.fullmatch(r'app-\d\.[0-9a-f]{10}\.js', f) and ('"%s"' % f) not in io.open(os.path.join(ROOT, 'index.html'), encoding='utf-8').read():
        os.remove(os.path.join(ROOT, f)); print('prep: swept a stray bundle ' + f)
s = run(['git', 'show', base + ':' + base3])
HUNKS = []
OLD1 = '''    if (ex.badTime) line += " " + window.__vpCountLine("1 line had a timing that could not be read.", "{n} lines had a timing that could not be read.", ex.badTime, { n: ex.badTime });'''
NEW1 = OLD1 + '''
    // Round %s (w2): the same rule one format over. An .lrc line with no stamp is not a caption this row can show, and
    // the converter dropped it in silence - measured with a three-line file holding one untimed line, the row read
    // "Subtitles loaded: mixed.lrc (2 lines)" and said nothing about the third. The own-subtitle row has named exactly
    // this since round 16974; the row beside it now says the same words.
    if (ex.noTime) line += " " + window.__vpCountLine("1 line had no timing and was left out.", "{n} lines had no timing and were left out.", ex.noTime, { n: ex.noTime });''' % N
OLD2 = '''      var badTiming12950 = window.__vpBadTimingLines12950 ? window.__vpBadTimingLines12950(subRaw12950) : 0;'''
NEW2 = OLD2 + '''
      // Round %s (w2): an .lrc file's lines that carry no stamp at all. srtToVtt hands .lrc to lrcToVtt, which keeps
      // only the stamped lines; nothing counted the rest, so the row's count was the cues and the missing line went
      // unmentioned. Only for an .lrc (no arrow line, a stamp on some line) - a .srt's stray text is a different rule.
      var noTiming%s = 0;
      if (subRaw12950.indexOf("-->") < 0 && /^\\s*\\[\\d+:\\d+(?:[.:]\\d+)?\\]/m.test(subRaw12950)) {
        subRaw12950.replace(/<\\d+:\\d+(?:[.:]\\d+)?>/g, "").split("\\n").forEach(function (row) {
          var t = row.trim();
          if (!t || /^\\[[a-z]+:/i.test(t)) return;                    // blank, or a tag such as [ar:] / [offset:]
          var m = /^\\s*((?:\\[\\d+:\\d+(?:[.:]\\d+)?\\]\\s*)+)(.*)$/.exec(row);
          if (!m || !m[2].trim()) noTiming%s++;
        });
      }''' % (N, N, N)
OLD3 = '''      setSubNote443("loaded", f.name, { badTime: badTiming12950 });'''
NEW3 = '''      setSubNote443("loaded", f.name, { badTime: badTiming12950, noTime: noTiming%s });''' % N
OLD4 = '''        setSubNote443("loaded", f.name, { n: cues.length, past: past9225, back: back9225, zero: shapes9230.zero || 0, blank: blank9225, badTime: badTiming12950 });'''
NEW4 = '''        setSubNote443("loaded", f.name, { n: cues.length, past: past9225, back: back9225, zero: shapes9230.zero || 0, blank: blank9225, badTime: badTiming12950, noTime: noTiming%s });''' % N
if 'Round %s (w2)' % N in s:
    cur = base3
    print('prep: the tree already carries the change')
else:
    for old, new in ((OLD1, NEW1), (OLD2, NEW2), (OLD3, NEW3), (OLD4, NEW4)):
        if old not in s:
            sys.exit('prep: a site is not in the bundle as expected: ' + old[:70])
        s = s.replace(old, new, 1)
    raw = s.encode('utf-8')
    new = 'app-3.%s.js' % hashlib.sha1(raw).hexdigest()[:10]
    open(os.path.join(ROOT, new), 'wb').write(raw)
    if new != base3 and os.path.exists(os.path.join(ROOT, base3)):
        os.remove(os.path.join(ROOT, base3))
    for f in ('index.html', 'scripts/bundles.manifest'):
        p2 = os.path.join(ROOT, f)
        t = io.open(p2, encoding='utf-8').read().replace(base3, new)
        with io.open(p2, 'w', encoding='utf-8', newline='') as fh: fh.write(t)
    subprocess.run(['node', '--check', os.path.join(ROOT, new)], cwd=ROOT, check=True)
    cur = new
    print('prep: the row names a lyric line with no timing (%s -> %s)' % (base3, cur))
with io.open(os.path.join(ROOT, GUARD), 'w', encoding='utf-8', newline=chr(10)) as fh:
    fh.write(io.open(GUARD_SRC, encoding='utf-8').read())
_self = os.path.abspath(__file__); _dst = os.path.join(ROOT, PREP)
if _self != _dst:
    io.open(_dst, 'w', encoding='utf-8', newline=chr(10)).write(io.open(_self, encoding='utf-8').read())
FILES = ['index.html', cur, 'scripts/bundles.manifest', GUARD, 'package.json', PREP]
module = '/tmp/patch-module-%s.py' % N
subprocess.run(['python3', 'scripts/mkpatch.py', module, base] + FILES + [base3], cwd=ROOT, check=True)
subprocess.run(['rm', '-rf', os.path.join(ROOT, 'tests/fixtures/__pycache__')], check=False)
subprocess.run(['chmod', '-R', 'a-w', os.path.join(ROOT, 'tests/fixtures')], check=False)
print('base ' + base)
print('files ' + ' '.join(FILES))
print('delete ' + base3)
print('patch ' + module)
