#!/usr/bin/env python3
"""Round 14110 (downloader): every code the server can send has a sentence on the card.

Re-runnable on purpose: land.py runs this inside the landing lock when main has moved under the round, so every step checks the
tree first and does nothing when its change is already there. Bundle names are derived from the tree.

    python3 scripts/prep-14110.py [ROOT]

Prints, last: the base sha, the exact paths the commit carries, the bundles it retires, and the module path.
"""
import glob
import hashlib
import json
import os
import re
import subprocess
import sys

ROOT = os.path.abspath(sys.argv[1] if len(sys.argv) > 1 else '.')
N = '14110'

# code -> (English sentence on the card, Hindi, Gujarati)
SENTENCES = [
    ("bad_body",
     "The app sent something the server could not read. Reload the page and try again.",
     "ऐप ने सर्वर को कुछ ऐसा भेजा जो वह पढ़ नहीं सका. पेज रीलोड करके दोबारा कोशिश करें.",
     "એપે સર્વરને એવું કંઈક મોકલ્યું જે તે વાંચી શક્યું નહીં. પેજ રીલોડ કરીને ફરી પ્રયાસ કરો."),
    ("bad_subs",
     "That caption language is not one this app can ask for. Pick a language the site offers.",
     "कैप्शन की वह भाषा इस ऐप से नहीं मांगी जा सकती. साइट जो भाषा देती है वह चुनें.",
     "કૅપ્શનની એ ભાષા આ એપમાંથી માંગી શકાતી નથી. સાઇટ જે ભાષા આપે છે તે પસંદ કરો."),
    ("bad_merge",
     "That container is not one this app can ask for. Pick MP4, WebM or MKV.",
     "वह कंटेनर इस ऐप से नहीं मांगा जा सकता. MP4, WebM या MKV चुनें.",
     "એ કન્ટેનર આ એપમાંથી માંગી શકાતું નથી. MP4, WebM કે MKV પસંદ કરો."),
    ("bad_vformat",
     "That video format is not one this app knows. Pick MP4, MP4 (smaller), WebM or MKV.",
     "वह वीडियो फ़ॉर्मैट इस ऐप को नहीं पता. MP4, MP4 (छोटा), WebM या MKV चुनें.",
     "એ વીડિયો ફૉર્મેટ આ એપને ખબર નથી. MP4, MP4 (નાનું), WebM કે MKV પસંદ કરો."),
    ("vformat_unavailable",
     "This server cannot make that video format right now. Pick another one, or keep the file as it is.",
     "यह सर्वर अभी वह वीडियो फ़ॉर्मैट नहीं बना सकता. दूसरा चुनें, या फ़ाइल जैसी है वैसी रखें.",
     "આ સર્વર હમણાં એ વીડિયો ફૉર્મેટ બનાવી શકતું નથી. બીજું પસંદ કરો, અથવા ફાઇલ જેમ છે તેમ રાખો."),
    ("convert_failed",
     "The video could not be converted on the server. Try the plain download, or another format.",
     "सर्वर पर वीडियो बदला नहीं जा सका. सादा डाउनलोड आज़माएं, या दूसरा फ़ॉर्मैट.",
     "સર્વર પર વીડિયો બદલી શકાયો નહીં. સાદું ડાઉનલોડ અજમાવો, અથવા બીજું ફૉર્મેટ."),
    ("bad_id",
     "That playlist or video id does not look right. Open the page it came from and copy the link again.",
     "वह प्लेलिस्ट या वीडियो आईडी ठीक नहीं लगती. जिस पेज से आई है उसे खोलकर लिंक दोबारा कॉपी करें.",
     "એ પ્લેલિસ્ટ કે વીડિયો આઈડી યોગ્ય લાગતી નથી. જે પેજ પરથી આવી છે તે ખોલીને લિંક ફરી કોપી કરો."),
    ("bad_origin",
     "This page is not one the server answers for. Open the app from its own address and try again.",
     "यह पेज वह नहीं है जिसे सर्वर जवाब देता है. ऐप को उसके अपने पते से खोलकर दोबारा कोशिश करें.",
     "આ પેજ એ નથી જેને સર્વર જવાબ આપે છે. એપને તેના પોતાના સરનામેથી ખોલીને ફરી પ્રયાસ કરો."),
    ("unreadable",
     "The page loaded, but the server could not read the video on it. Try again later, or use the page's own download button.",
     "पेज खुल गया, पर सर्वर उस पर का वीडियो पढ़ नहीं सका. बाद में कोशिश करें, या पेज के अपने डाउनलोड बटन से लें.",
     "પેજ ખૂલી ગયું, પણ સર્વર તેના પરનો વીડિયો વાંચી શક્યું નહીં. પછી પ્રયાસ કરો, અથવા પેજના પોતાના ડાઉનલોડ બટનથી લો."),
]


# Sentences that are already on the card but had no Hindi or Gujarati row. They are the downloader's own two - a download that did
# not finish and a link that could not be read - and the guard found them while it was checking the nine codes.
TRANS_ONLY = [
    ("This download did not finish. Tap Retry, or try again in a minute.",
     "यह डाउनलोड पूरा नहीं हुआ. Retry दबाएं, या एक मिनट बाद दोबारा कोशिश करें.",
     "આ ડાઉનલોડ પૂરું નથી થયું. Retry દબાવો, અથવા એક મિનિટ પછી ફરી પ્રયાસ કરો."),
    ("The link could not be read. Try again in a minute.",
     "लिंक पढ़ा नहीं जा सका. एक मिनट बाद दोबारा कोशिश करें.",
     "લિંક વાંચી શકાઈ નહીં. એક મિનિટ પછી ફરી પ્રયાસ કરો."),
]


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


# 1. the card's error table
b2, _ = named('2')
card = read(b2)
missing = [s for s in SENTENCES if ('%s: "' % s[0]) not in card]
if missing:
    anchor = '    bad_answer: "The free server answered with something that was not a task. Try again in a minute."'
    if anchor not in card:
        raise SystemExit('prep: the error table is not where it was')
    block = ',\n'.join('    %s: "%s"' % (s[0], s[1]) for s in missing)
    card = once(card, anchor, anchor + ',\n' +
                '    // Round 14110 (downloader): the seven codes the server can send that had no sentence of their own, so they\n'
                '    // landed on "Something went wrong. Please try again." - which is wrong advice for a conversion that failed and\n'
                '    // says nothing at all about a container or a format this server cannot make.\n' + block,
                'the card: the missing sentences')
    write(b2, card)
    print('prep: %d error sentence(s) added to the card' % len(missing))
else:
    print('prep: the card already has every sentence')

# 2. their translations
b1, _ = named('1')
t1 = read(b1)
need = [s for s in SENTENCES if 'TR_MSG["%s"]' % s[1] not in t1]
if need:
    anchor = '  TR_MSG["Container:"]'
    if anchor not in t1:
        raise SystemExit('prep: no TR_MSG row to anchor the new translations on')
    end = t1.index('\n', t1.index(anchor))
    rows = [(s[1], s[2], s[3]) for s in need] + [t for t in TRANS_ONLY if 'TR_MSG["%s"]' % t[0] not in t1]
    block = ('\n  /* Round 14110 (downloader): the sentences the card now has for the nine codes that had none, and the two it had\n'
             '     with no Hindi or Gujarati row, in the three languages the app speaks. */\n'
             + '\n'.join('  TR_MSG["%s"] = ["%s", "%s"];' % r for r in rows))
    t1 = t1[:end] + block + t1[end:]
    write(b1, t1)
    print('prep: %d translation row(s) added' % len(need))
else:
    print('prep: the translations are already there')

# 3. the lane note, the index row, the version
note = read('docs/lane-notes/downloader.md')
if '## Round 14110 (downloader lane)' not in note:
    section = '''
## Round 14110 (downloader lane): every code the server can send has a sentence

Measured against the tree at 4c934956: `server/app.py` can send 26 error codes (read from its `Bad(...)` calls, its error
assignments and its classified exceptions) and the card's `ERR` table carried 24 sentences. Nine codes had none - `bad_body`,
`bad_subs`, `bad_merge`, `bad_vformat`, `vformat_unavailable`, `convert_failed` and `unreadable` - so every one of them landed on
"Something went wrong. Please try again." Three of those are codes this lane introduced (the container from 13954, the video format
from 13964), and for `convert_failed` the advice is actively wrong: the conversion failed, so trying the same thing again fails the
same way.

Each of the nine has a sentence now, and each sentence has its Hindi and Gujarati row. The guard is
`tests/round14110-every-server-code-has-a-sentence.test.cjs`: it reads the codes out of `server/app.py` and the `ERR` table out of the
page the app serves, and fails for any code the server can send that has no sentence, and for any sentence with no translation row.
A code added tomorrow cannot land nameless.

Two behaviours measured the same night and left alone, because both are right:
- retry after a cancel: on the deployed server, POST, DELETE (`{"cancelled": true}`), POST the same body again answers with a new id
  and status running - the tombstone answers polls about the old id and does not block a fresh request;
- duplicates: a second identical request answers with the task already doing it (round 13990), so a queue row and a single download
  of the same request share one task and both save the file when it lands.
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


# 4. relink and check
def drop_orphan_bundles():
    named_now = {named('1')[0], named('2')[0]}
    tracked = set(subprocess.run(['git', 'ls-tree', '--name-only', 'HEAD'], cwd=ROOT, capture_output=True, text=True).stdout.split())
    for f in sorted(glob.glob(os.path.join(ROOT, 'app-*.js'))):
        base = os.path.basename(f)
        if base not in named_now and base not in tracked:
            os.remove(f)
            print('prep: removed the orphan bundle %s' % base)


def carries_its_content(name):
    with open(os.path.join(ROOT, name), 'rb') as fh:
        return hashlib.sha1(fh.read()).hexdigest()[:10] == name.split('.')[-2]


drop_orphan_bundles()
for prefix in ('1', '2'):
    tree_name, _head = named(prefix)
    if carries_its_content(tree_name):
        continue
    subprocess.run(['node', 'scripts/vp-relink.cjs', tree_name], cwd=ROOT, check=True)
subprocess.run(['sh', 'scripts/check-bundles.sh'], cwd=ROOT, check=True)
subprocess.run(['node', 'tests/round373-trcoverage.test.cjs'], cwd=ROOT, check=True)

# 5. the plan
new1, head1 = named('1')
new2, head2 = named('2')
FILES = ['index.html', new1, new2, 'package.json', 'rounds/NUMBERS.md', 'scripts/bundles.manifest',
         'scripts/prep-14110.py', 'docs/lane-notes.md', 'docs/lane-notes/downloader.md',
         'tests/round14110-every-server-code-has-a-sentence.test.cjs']
GONE = [n for n in (head1, head2) if n and n not in (new1, new2)]
base = subprocess.run(['git', 'rev-parse', 'HEAD'], cwd=ROOT, capture_output=True, text=True).stdout.strip()
module = 'scripts/patch-14110.py'
subprocess.run(['python3', 'scripts/mkpatch.py', '--declarations-only', 'rounds/NUMBERS.md',
                '--declarations-only', 'package.json', module, base] + FILES + GONE + ['rounds/NUMBERS.md'],
               cwd=ROOT, check=True)
print('base ' + base)
print('files ' + ' '.join(FILES))
print('delete ' + ' '.join(GONE))
print('patch ' + module)
