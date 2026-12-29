#!/usr/bin/env python3
"""Round 13962 (downloader): the format label names the codec, and the filename hint tells the truth.

Re-runnable on purpose: land.py runs this inside the landing lock when main has moved under the round, so every step checks the
tree first and does nothing when its change is already there. Bundle names are derived from the tree (index.html and
HEAD:index.html), never carried in from an older base - a copied bundle silently drops the rows another lane added to the same
file.

    python3 scripts/prep-13962.py [ROOT]

Prints, last: the base sha, the exact paths the commit carries, the bundles it retires, and the module path.
"""
import hashlib
import json
import os
import re
import subprocess
import sys

ROOT = os.path.abspath(sys.argv[1] if len(sys.argv) > 1 else '.')

OLD_HINT = "Leave it empty to keep the site's own name. {title}, {site} and {date} are filled in."
NEW_HINT = "Leave it empty to use the video's title. {title}, {site} and {date} are filled in."
OLD_HI = "खाली छोड़ें तो साइट का अपना नाम रहेगा. {title}, {site} और {date} भर दिए जाते हैं."
OLD_GU = "ખાલી છોડો તો સાઇટનું પોતાનું નામ રહેશે. {title}, {site} અને {date} ભરી દેવામાં આવે છે."
NEW_HI = "खाली छोड़ें तो वीडियो का शीर्षक इस्तेमाल होगा। {title}, {site} और {date} भर दिए जाते हैं।"
NEW_GU = "ખાલી છોડો તો વિડિયોનું શીર્ષક વપરાશે. {title}, {site} અને {date} ભરી દેવામાં આવે છે."

CODEC = '''  // Round 13962 (downloader): the codec a format carries, in the name a person recognises. The server has sent vcodec and
  // acodec on every format since the info answer was written, and the label named the resolution, the container and the size and
  // never the codec - so two 1080p mp4 rows a person cannot tell apart in the list looked identical, and the one that plays on an
  // older phone was a coin toss. A codec this list has no name for is shown as its own token rather than hidden.
  function codecLab13962(v) {
    var s = String(v || "").toLowerCase();
    if (!s || s === "none") return "";
    if (/^(avc|h264|avc1)/.test(s)) return "H.264";
    if (/^(hev|hvc|h265|hevc)/.test(s)) return "H.265";
    if (/^(av01|av1)/.test(s)) return "AV1";
    if (/^vp0?9/.test(s)) return "VP9";
    if (/^vp0?8/.test(s)) return "VP8";
    if (/^(mp4a|aac)/.test(s)) return "AAC";
    if (/^opus/.test(s)) return "Opus";
    if (/^vorbis/.test(s)) return "Vorbis";
    return s.split(".")[0].toUpperCase();
  }
'''


def read(path):
    with open(os.path.join(ROOT, path), encoding='utf-8') as fh:
        return fh.read()


def write(path, text):
    with open(os.path.join(ROOT, path), 'w', encoding='utf-8') as fh:
        fh.write(text)


def once(text, old, new, label):
    if text.count(old) != 1:
        raise SystemExit('prep: %s: expected one anchor, found %d' % (label, text.count(old)))
    return text.replace(old, new)


def named(prefix):
    tree = re.search(r'app-%s\.[0-9a-f]{10}\.js' % prefix, read('index.html'))
    head_html = subprocess.run(['git', 'show', 'HEAD:index.html'], cwd=ROOT, capture_output=True, text=True).stdout
    head = re.search(r'app-%s\.[0-9a-f]{10}\.js' % prefix, head_html)
    if not tree:
        raise SystemExit('prep: index.html names no app-%s bundle' % prefix)
    return tree.group(0), (head.group(0) if head else None)


# 1. the format label carries the codec
b2, _ = named('2')
card = read(b2)
if 'codecLab13962' not in card:
    card = once(card, '  function mb(n) { return n ? " (~" + (n / 1048576).toFixed(n > 10485760 ? 0 : 1) + " MB)" : ""; }',
                '  function mb(n) { return n ? " (~" + (n / 1048576).toFixed(n > 10485760 ? 0 : 1) + " MB)" : ""; }\n\n' + CODEC,
                'the card: the codec helper')
    card = once(card,
                '''      var lab = (f.height ? f.height + "p " : (f.note || "") + " ") + (f.ext || "") + mb(f.size) + (f.kind === "video" ? " + " + T("audio merge") : "");''',
                '''      // Round 13962 (downloader): the codec is part of the name, between the container and the size.
      var codec = codecLab13962(f.vcodec) || codecLab13962(f.acodec);
      var lab = (f.height ? f.height + "p " : (f.note || "") + " ") + (f.ext || "") + (codec ? " " + codec : "") + mb(f.size) + (f.kind === "video" ? " + " + T("audio merge") : "");''',
                'the card: the label')
    write(b2, card)
    print('prep: %s names the codec in the format label' % b2)
else:
    print('prep: the format label already names the codec')

# 1b. the card sets the hint through T(), so the literal sentence lives there too
b2b, _ = named('2')
card2 = read(b2b)
if OLD_HINT in card2:
    write(b2b, card2.replace(OLD_HINT, NEW_HINT))
    print('prep: the hint sentence is replaced in %s' % b2b)
else:
    print('prep: the hint sentence in the card is already the new one')

# 2. the filename hint says what the default really is
html = read('index.html')
if OLD_HINT in html:
    write('index.html', html.replace(OLD_HINT, NEW_HINT))
    print('prep: the filename hint now says the video title is the default')
else:
    print('prep: the filename hint already tells the truth')

# 3. its translation rows, keyed by the English sentence
b1, _ = named('1')
t1 = read(b1)
if OLD_HINT in t1:
    t1 = t1.replace('"%s": ["%s", "%s"]' % (OLD_HINT.replace('"', '\\"'), OLD_HI, OLD_GU),
                    '"%s": ["%s", "%s"]' % (NEW_HINT.replace('"', '\\"'), NEW_HI, NEW_GU))
    write(b1, t1)
    print('prep: the hint row is re-keyed in Hindi and Gujarati')
elif NEW_HINT in t1:
    print('prep: the hint row is already re-keyed')
else:
    raise SystemExit('prep: the filename hint row was not found in %s' % b1)

# 4. the lane note, the index row it raises, and the version
note = read('docs/lane-notes/downloader.md')
if '## Round 13962 (downloader lane)' not in note:
    section = '''
## Round 13962 (downloader lane): the format label names the codec, and the filename hint tells the truth

Two labels the download card had wrong, both measured on the card itself.

The format list built its row as `height + "p " + ext + size` - so two 1080p mp4 rows that differ only in codec read the same,
and the codec the server has sent on every format since the info answer was written (`vcodec`/`acodec`) never reached the page.
The label now carries it between the container and the size ("1080p mp4 H.264 (~19.1 MB)"), through one small table: avc/h264 ->
H.264, hev/hvc -> H.265, av01 -> AV1, vp9/vp09 -> VP9, vp8 -> VP8, mp4a/aac -> AAC, opus -> Opus, vorbis -> Vorbis, and anything
else as its own first token uppercased - a codec this list has no name for is shown, not hidden. Codec names are not sentences,
so no translation row was needed for them.

The filename hint said "Leave it empty to keep the site's own name." The server's default name is the media title (round 13204
decides the saved name from the title, the site and the date), so the hint now says "Leave it empty to use the video's title."
The Hindi and Gujarati rows are re-keyed to the new English sentence, because the row is keyed by the sentence itself.

The guard is `tests/round13962-the-format-label-names-the-codec.browser.cjs`, driven from the card with a stubbed API that reports
two 1080p rows differing only in codec: both labels name their codec (H.264 and VP9), and the filename hint says the title is the
default and no longer says the site's own name is kept.
'''
    write('docs/lane-notes/downloader.md', note + section)
    idx = read('docs/lane-notes.md')
    m = re.search(r'\| \[downloader\.md\]\(lane-notes/downloader\.md\) \| (\d+) \|', idx)
    idx = idx[:m.start(1)] + str(int(m.group(1)) + 1) + idx[m.end(1):]
    write('docs/lane-notes.md', idx)
    print('prep: the lane note is added and its index row now says %d' % (int(m.group(1)) + 1))
else:
    print('prep: the lane note is already there')

pkg = json.loads(read('package.json'))
base_pkg = json.loads(subprocess.run(['git', 'show', 'HEAD:package.json'], cwd=ROOT, capture_output=True, text=True).stdout)


def step(v):
    major, minor = int(v.split('.')[0]), int(v.split('.')[1]) + 1
    if minor > 9:
        major, minor = major + 1, 0
    return '%d.%d.0' % (major, minor)


want = step(base_pkg['version'])
if pkg['version'] != want:
    write('package.json', read('package.json').replace('"version": "%s"' % pkg['version'], '"version": "%s"' % want, 1))
    print('prep: package.json %s -> %s' % (pkg['version'], want))
else:
    print('prep: package.json is already %s' % want)


# 5. relink whatever changed, and check the tree
def carries_its_content(name):
    with open(os.path.join(ROOT, name), 'rb') as fh:
        return hashlib.sha1(fh.read()).hexdigest()[:10] == name.split('.')[-2]


for prefix in ('1', '2'):
    tree_name, _head = named(prefix)
    if carries_its_content(tree_name):
        continue
    subprocess.run(['node', 'scripts/vp-relink.cjs', tree_name], cwd=ROOT, check=True)
subprocess.run(['sh', 'scripts/check-bundles.sh'], cwd=ROOT, check=True)
subprocess.run(['node', 'tests/round373-trcoverage.test.cjs'], cwd=ROOT, check=True)

# 6. the plan
new1, head1 = named('1')
new2, head2 = named('2')
FILES = ['index.html', new1, new2, 'package.json', 'rounds/NUMBERS.md', 'scripts/bundles.manifest',
         'scripts/prep-13962.py', 'docs/lane-notes.md', 'docs/lane-notes/downloader.md',
         'tests/round13962-the-format-label-names-the-codec.browser.cjs']
GONE = [n for n in (head1, head2) if n and n not in (new1, new2)]
base = subprocess.run(['git', 'rev-parse', 'HEAD'], cwd=ROOT, capture_output=True, text=True).stdout.strip()
module = 'scripts/patch-13962.py'
subprocess.run(['python3', 'scripts/mkpatch.py', '--declarations-only', 'rounds/NUMBERS.md',
                '--declarations-only', 'package.json', module, base] + FILES + GONE + ['rounds/NUMBERS.md'],
               cwd=ROOT, check=True)
print('base ' + base)
print('files ' + ' '.join(FILES))
print('delete ' + ' '.join(GONE))
print('patch ' + module)
