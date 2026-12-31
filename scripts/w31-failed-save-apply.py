#!/usr/bin/env python3
"""Round NUM (w31): a file save that cannot start says the save failed, not the clipboard.

Eleven save chips and one shared save helper answer a download that never started with the clipboard sentence
("Could not copy - the browser would not let this page use the clipboard. Select the text and copy it by hand.").
A person who taps "Save list as text file" reads that as "the clipboard was blocked" and goes looking for text on the
page to select - there is none. The app already owns the true sentence, "Could not save the file. Try again.", with its
Hindi and Gujarati rows (round 11791 gave it to the two playlist chips).

Measured on the base at 390x844 with 500 picked files: with URL.createObjectURL throwing, "Save list as text file" said
"Could not copy - the browser would not let this page use the clipboard. Select the text and copy it by hand."

The sweep is the same rule the guard applies: the sentence must be inside the catch that belongs to the try that creates
the download. A loose window that only looks for `.download` within 1,500 characters reported 22 sites, ten of them copy
handlers that sit after a save in the same block and were right.
"""
import glob
import hashlib
import io
import os
import re
import subprocess
import sys

CLIP = ('Could not copy - the browser would not let this page use the clipboard. '
        'Select the text and copy it by hand.')
SAVE = 'Could not save the file. Try again.'
EXPECT = 12
NUM = os.environ.get('VP_NUM') or (sys.argv[1] if len(sys.argv) > 1 else 'NUM')
GUARD = 'tests/round%s-a-failed-save-does-not-blame-the-clipboard.browser.cjs' % NUM
TEMPLATE = 'scripts/w31-failed-save-guard.tpl.cjs'


def read(p):
    return io.open(p, encoding='utf-8').read()


def write(p, t):
    d = os.path.dirname(p)
    if d:
        os.makedirs(d, exist_ok=True)
    io.open(p, 'w', encoding='utf-8', newline='\n').write(t)


def fix_source(s, where):
    """Replace the clipboard sentence in every catch that answers a download. Counts and refuses, never guesses."""
    out = []
    last = 0
    done = 0
    i = -1
    while (i := s.find(CLIP, i + 1)) >= 0:
        c = s.rfind('catch', 0, i)
        if c < 0 or i - c > 320:
            continue
        t = s.rfind('try', 0, c)
        if t < 0:
            continue
        body = s[t:c]
        if '.download' not in body or len(body) > 2500:
            continue
        out.append(s[last:i])
        out.append(SAVE)
        last = i + len(CLIP)
        done += 1
    out.append(s[last:])
    return ''.join(out), done


def patch_bundles():
    changed = []
    total = 0
    for old in sorted(glob.glob('app-*.js')):
        s = read(old)
        new_s, done = fix_source(s, old)
        if not done:
            continue
        total += done
        data = new_s.encode('utf-8')
        name = old.split('.')[0] + '.' + hashlib.sha1(data).hexdigest()[:10] + '.js'
        open(name, 'wb').write(data)
        os.remove(old)
        html = read('index.html')
        if html.count('src="%s"' % old) != 1:
            raise SystemExit('round %s: index.html does not name %s once' % (NUM, old))
        write('index.html', html.replace('src="%s"' % old, 'src="%s"' % name))
        man = [l for l in read('scripts/bundles.manifest').splitlines() if l.strip()]
        outp = []
        for line in man:
            parts = line.split()
            outp.append('%s %s' % (name, name.split('.')[1]) if parts and parts[0] == old else line)
        write('scripts/bundles.manifest', '\n'.join(outp) + '\n')
        changed.append((old, name, done))
    if total != EXPECT:
        raise SystemExit('round %s: the sweep fixed %d save paths, the measurement found %d - the tree is not the one this '
                         'round was written against' % (NUM, total, EXPECT))
    return changed, total


LANE_HEAD = ('# Lane w31 notes\n\n'
             'The big-data and long-session seam: what the app says when a playlist, an import, an export or a store is\n'
             'large, measured against what it does.\n')

LANE_NOTE = '''
## Round {num} (w31): a file save that cannot start says the save failed, not the clipboard

Twelve places answer a download that never started with the clipboard sentence: "Could not copy - the browser would not
let this page use the clipboard. Select the text and copy it by hand." Round 11791 found the same shape on two playlist
chips and gave them the true sentence the app already translates - "Could not save the file. Try again." - but the sweep
stopped at the two chips it was reading, so ten save paths kept it: Watch later as a text file, the queue as a text file
and as .m3u, all playlists as a text file, watch stats, continue watching, all moments, the shared notes/favourites text
helper, the bookmarks HTML file, the OPML file, the shared library save helper, and the local file list.

Measured on the base at 390x844 with 500 picked files (the largest list the app holds), with `URL.createObjectURL` throwing
the way a blocked download does: tapping "Save list as text file" said the clipboard was refused and told the person to
select the text and copy it by hand - there is no text on that card to select, and the clipboard was never asked. The same
chip with the browser able to save writes 500 numbered rows and says "File list saved as a text file".

The rule the sweep applies, and the one the guard applies to the assembled page: the sentence must sit in the catch that
belongs to the try that creates the download. A window that only looks for `.download` nearby reported 22 sites, ten of
them copy handlers that legitimately sit after a save in the same block - a sweep loose enough to catch all twelve would
have rewritten the ten that were right.

Guard: `{guard}` - the sweep plus the measurement, with the healthy 500-row save as the control, so a chip that stopped
saving cannot pass as a fix.
'''


def add_lane_note():
    p = 'docs/lane-notes/w31.md'
    body = read(p) if os.path.exists(p) else LANE_HEAD
    marker = '## Round %s (w31)' % NUM
    if marker not in body:
        body = body + ('' if body.endswith('\n') else '\n') + LANE_NOTE.format(num=NUM, guard=GUARD)
        write(p, body)
    idx = read('docs/lane-notes.md')
    n = len(re.findall(r'^## ', read(p), re.M))
    row = '| [w31.md](lane-notes/w31.md) | %d | Big data and long sessions: what the app says about a large playlist, a large import or export and a full store, measured against what it does. |' % n
    if '[w31.md](lane-notes/w31.md)' in idx:
        idx = re.sub(r'\| \[w31\.md\]\(lane-notes/w31\.md\) \| \d+ \|', '| [w31.md](lane-notes/w31.md) | %d |' % n, idx, count=1)
    else:
        idx = idx.replace('\nThe rows above sum to', '\n' + row + '\nThe rows above sum to', 1)
    total = sum(int(x) for x in re.findall(r'^\| \[[^\]]+\]\(lane-notes/[^)]+\) \| (\d+) \|', idx, re.M))
    idx = re.sub(r'The rows above sum to \d+ sections', 'The rows above sum to %d sections' % total, idx, count=1)
    write('docs/lane-notes.md', idx)
    return n, total


if __name__ == '__main__':
    if not re.match(r'^\d+$', NUM):
        raise SystemExit('round %s: set VP_NUM to the claimed number before running this' % NUM)
    changed, total = patch_bundles()
    write(GUARD, read(TEMPLATE).replace('%NUM%', NUM))
    n, idx_total = add_lane_note()
    print('applied round %s: %d save path(s) in %s; w31.md has %d sections, index says %d'
          % (NUM, total, ', '.join('%s -> %s (%d)' % c for c in changed), n, idx_total))
