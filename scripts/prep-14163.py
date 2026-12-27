#!/usr/bin/env python3
"""Round 14163 (downloader): the kind you choose is the file you get, or a sentence saying why it cannot be.

Re-runnable on purpose: land.py runs this inside the landing lock when main has moved under the round, so every step checks the
tree first and does nothing when its change is already there.

    python3 scripts/prep-14163.py [ROOT]

Prints, last: the base sha, the exact paths the commit carries, the bundles it retires, and the module path.
"""
import glob
import hashlib
import os
import re
import subprocess
import sys

ROOT = os.path.abspath(sys.argv[1] if len(sys.argv) > 1 else '.')
N = '14163'

# The two codes, and the sentence each one says. The app reads them out of its ERR table, so they are written there and translated
# like every other code (round 373, round 14110's guard).
SENTENCES = [
    ('no_audio_only', 'This link has no separate audio track, so there is no audio file to keep as it is. Ask for MP3 to get just '
                      'the sound.'),
    ('no_video', 'This link carries sound only, with no video to save. Ask for Audio to keep it as it is, or MP3 to convert it.'),
]
TRANS = [
    (SENTENCES[0][1], 'इस लिंक में अलग ऑडियो ट्रैक नहीं है, इसलिए जैसा है वैसा ऑडियो फ़ाइल नहीं बन सकती. सिर्फ़ आवाज़ के लिए MP3 चुनें.',
     'આ લિંકમાં અલગ ઓડિયો ટ્રેક નથી, એટલે જેમ છે તેમ ઓડિયો ફાઇલ ન બની શકે. ફક્ત અવાજ માટે MP3 પસંદ કરો.'),
    (SENTENCES[1][1], 'इस लिंक में सिर्फ़ आवाज़ है, सेव करने के लिए वीडियो नहीं. जैसा है वैसा रखने के लिए Audio चुनें, या बदलने के लिए MP3.',
     'આ લિંકમાં ફક્ત અવાજ છે, સાચવવા માટે વિડિયો નથી. જેમ છે તેમ રાખવા Audio પસંદ કરો, અથવા બદલવા MP3.'),
]

CHECK = '''    # Round 14163 (downloader): the kind a person chose is the shape of the file they get. yt-dlp's own fallback is what broke
    # that promise in both directions: "Audio file (no conversion)" on a link whose only stream carries video downloaded the video
    # and saved it as .mp4, and "Video" on an audio-only link downloaded the sound and saved it as .m4a - both with the queue row
    # still naming the kind that was asked for. Measured, real files: flower.mp4 asked for as Audio came back 1,128,375 bytes of
    # h264+aac; the SoundCloud track asked for as Video came back 4,315,798 bytes of aac only. So the shape is checked against the
    # stream yt-dlp actually used, and a request that cannot be honoured says so instead of handing back the other thing.
    if kind == "audio" and str(i.get("vcodec") or "none") != "none":
        raise Bad("no_audio_only", "This link has no separate audio track, so there is no audio file to keep as it is. "
                                   "Ask for MP3 to get just the sound.")
    if kind in ("video", "muted") and str(i.get("vcodec") or "none") == "none":
        raise Bad("no_video", "This link carries sound only, with no video to save. Ask for Audio to keep it as it is, "
                              "or MP3 to convert it.")
'''

ANCHOR = '''            if n == len(attempts) - 1: raise
    if (i.get("extractor_key") or "").lower().startswith("youtube"): raise Bad("youtube_blocked", "YouTube blocked.")'''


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


# 1. the server refuses the swap
server = read('server/app.py')
if 'no_audio_only' not in server:
    if ANCHOR not in server:
        raise SystemExit('prep: the download loop is not where it was')
    server = once(server, ANCHOR, ANCHOR + '\n' + CHECK, 'the server: the shape check')
    write('server/app.py', server)
    print('prep: the server refuses a kind the link cannot give')
else:
    print('prep: the server already checks the shape')

# 2. the two sentences on the card
b2, _ = named('2')
card = read(b2)
missing = [s for s in SENTENCES if ('%s: "' % s[0]) not in card]
if missing:
    anchor = ('    bad_answer: "The free server answered with something that was not a task. Try again in a minute."')
    if anchor not in card:
        m = re.search(r'    bad_answer: "[^"]*"', card)
        if not m:
            raise SystemExit('prep: the error table is not where it was')
        anchor = m.group(0)
    block = ',\n'.join('    %s: "%s"' % (s[0], s[1]) for s in missing)
    card = once(card, anchor, anchor + ',\n' +
                '    // Round 14163 (downloader): the two answers a link that cannot give the shape a person asked for now gets, so\n'
                '    // the refusal says which shape is missing and what to ask for instead of handing back the other file.\n' + block,
                'the card: the two sentences')
    write(b2, card)
    print('prep: %d error sentence(s) added to the card' % len(missing))
else:
    print('prep: the card already has both sentences')

# 3. their translations
b1, _ = named('1')
tr = read(b1)
rows = [(s, hi, gu) for (s, hi, gu) in TRANS if ('TR_MSG["%s"]' % s) not in tr and ('"%s":' % s) not in tr]
if rows:
    # Inside the dictionary, beside the rows 14110 wrote: appending after the closing })(); puts the assignments outside the
    # function that defines TR_MSG, so the page throws and round 8513 says it does not load.
    anchor = ('TR_MSG["The video could not be converted on the server. Try the plain download, or another format."]')
    i = tr.find(anchor)
    if i < 0:
        raise SystemExit('prep: the dictionary rows are not where they were')
    end = tr.find('\n', i)
    block = ('\n  /* Round 14163 (downloader): the two refusals above, in the three languages the app speaks. */\n'
             + '\n'.join('  TR_MSG["%s"] = ["%s", "%s"];' % (s, hi, gu) for (s, hi, gu) in rows))
    tr = tr[:end] + block + tr[end:]
    write(b1, tr)
    print('prep: %d translation row(s) added' % len(rows))
else:
    print('prep: the translations are already there')

# 4. the lane note, the index row
note = read('docs/lane-notes/downloader.md')
if '## Round 14163 (downloader lane)' not in note:
    section = '''
## Round 14163 (downloader lane): "Queue links as Audio" handed back the video, and "Video" handed back the sound

Four promises the downloader makes, measured with the real yt-dlp and the real ffmpeg on 2026-12-25 - not stubs:

  - **MP3 quality 128k / 192k / 320k** - true. A 5 s CC0 clip (flower.mp4, h264+aac) gave 81,938 bytes at a 128 kbps stream,
    122,834 at 192 kbps and 204,626 at 320 kbps: three really different files. The chips send `quality` 128/192/320, 192 the default.
  - **Write title and artist tags** - true where the site has an artist. The SoundCloud track (Forss - Flickermood) with tags on came
    back with title "Flickermood" and artist "Forss" in the file; with tags off, no tags at all. A direct .mp4 carries a title and no
    artist, because there is no artist to write - the source, not the app. Both download paths send `tags: true`.
  - **Filename pattern** - true. `{title} - {site}` gave "flower - Generic.mp3", an empty pattern gave "flower.mp3", and a pattern
    carrying a path separator is flattened ("{site}/{title}" -> "Fixture Fixture Clip.mp3") with the file's own extension.
  - **Queue links as Video / Audio** - **false, in both directions.** A direct .mp4 whose only stream carries video, asked for as
    "Audio file (no conversion)", came back as the video: 1,128,375 bytes, h264+aac, .mp4 - byte for byte the file "Video" gives. The
    SoundCloud track, asked for as "Video", came back as the sound: 4,315,798 bytes, aac only, .m4a - the file "Audio" gives. In both
    cases the queue row still named the kind the person chose.

The cause is yt-dlp's own fallback: the server asks for `bestaudio/best` or `bv*+ba/b`, and when the link has no stream of that shape
yt-dlp quietly gives the other one. Nothing checked the shape of what came back, so the promise was made by the label and broken by
the download.

The server checks it now, against the stream yt-dlp actually used, and refuses in words: `no_audio_only` ("This link has no separate
audio track, so there is no audio file to keep as it is. Ask for MP3 to get just the sound.") and `no_video` ("This link carries sound
only, with no video to save. Ask for Audio to keep it as it is, or MP3 to convert it."), both with their Hindi and Gujarati rows.

Guard: `tests/round14163-the-kind-you-choose-is-the-file-you-get_test.py` - both directions refused with those codes, and both
directions still downloaded where the link really has the shape asked for. Red with the check removed, green with it.
'''
    write('docs/lane-notes/downloader.md', note + section)
    idx = read('docs/lane-notes.md')
    m = re.search(r'\| \[downloader\.md\]\(lane-notes/downloader\.md\) \| (\d+) \|', idx)
    idx = idx[:m.start(1)] + str(int(m.group(1)) + 1) + idx[m.end(1):]
    write('docs/lane-notes.md', idx)
    print('prep: the lane note is added and its index row now says %d' % (int(m.group(1)) + 1))
else:
    print('prep: the lane note is already there')

# 5. relink and check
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

# 6. the plan
new1, head1 = named('1')
new2, head2 = named('2')
FILES = ['index.html', new1, new2, 'package.json', 'rounds/NUMBERS.md', 'scripts/bundles.manifest', 'server/app.py',
         'scripts/prep-14163.py', 'docs/lane-notes.md', 'docs/lane-notes/downloader.md',
         'tests/round14163-the-kind-you-choose-is-the-file-you-get_test.py',
         'tests/round14163-the-kind-you-choose-is-the-file-you-get.test.cjs']
GONE = [n for n in (head1, head2) if n and n not in (new1, new2)]
base = subprocess.run(['git', 'rev-parse', 'HEAD'], cwd=ROOT, capture_output=True, text=True).stdout.strip()
module = 'scripts/patch-14163.py'
subprocess.run(['python3', 'scripts/mkpatch.py', '--declarations-only', 'rounds/NUMBERS.md',
                '--declarations-only', 'package.json', module, base] + FILES + GONE + ['rounds/NUMBERS.md'],
               cwd=ROOT, check=True)
print('base ' + base)
print('files ' + ' '.join(FILES))
print('delete ' + ' '.join(GONE))
print('patch ' + module)
