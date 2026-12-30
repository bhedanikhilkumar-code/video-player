#!/usr/bin/env python3
"""Round 14352 (downloader): the container and the video format ride the backup.

App round: `vp-dl-merge` and `vp-dl-vformat` are the two choices the download card keeps for a person, and neither was in VP_RAW_KEYS -
the table the backup exports and the restore writes back - so a restore on a new phone kept the audio format, the quality, the tags and the
filename pattern beside them and silently reset the container and the video format. The per-device stores (`vp-dl-caps`, `vp-dl-task.v1`)
stay out on purpose. Re-runnable: land.py runs this inside the landing lock, so the bundle is found from the tree and the edit is checked.

    python3 scripts/prep-14352.py [ROOT]

Prints, last: the base sha, the exact paths the commit carries, the bundle it deletes, and the module path.
"""
import os
import re
import subprocess
import sys

ROOT = os.path.abspath(sys.argv[1] if len(sys.argv) > 1 else '.')
N = '14352'
G = 'tests/round14352-the-container-and-the-video-format-ride-the-backup.browser.cjs'
NOTE = 'docs/lane-notes/downloader.md'
INDEX = 'docs/lane-notes.md'
BUNDLE_RE = re.compile(r'app-1\.[0-9a-f]{10}\.js')


def read(path):
    with open(os.path.join(ROOT, path), encoding='utf-8') as fh:
        return fh.read()


def write(path, text):
    with open(os.path.join(ROOT, path), 'w', encoding='utf-8', newline='\n') as fh:
        fh.write(text)


def run(args):
    return subprocess.run(args, cwd=ROOT, capture_output=True, text=True, check=True).stdout


ANCHOR = 'VP_RAW_KEYS["vp-dl-bulkkind"] = /^(video|mp3|audio|muted)$/;'
ADDED = ANCHOR + '''
  /* Round 14352 (downloader): the container and the video format are the two choices the download card keeps for a person, and
     neither was in this table - so a restore on a new phone kept the audio format, the quality, the tags and the filename pattern
     and quietly reset the container and the video format to their defaults. Both ride the backup as validated plain strings, the
     same way the choices beside them do. What stays out is deliberate: vp-dl-caps is this device's cap and vp-dl-task.v1 is a
     download running right now, which is work on this device rather than a setting to carry. */
  VP_RAW_KEYS["vp-dl-merge"] = /^(mp4|webm|mkv)$/;
  VP_RAW_KEYS["vp-dl-vformat"] = /^(mp4|mp4-small|webm|mkv)$/;'''

base = run(['git', 'rev-parse', 'HEAD']).strip()
base_bundle = BUNDLE_RE.search(run(['git', 'show', 'HEAD:index.html'])).group(0)
cur_bundle = BUNDLE_RE.search(read('index.html')).group(0)
prepared = (cur_bundle != base_bundle and os.path.exists(os.path.join(ROOT, cur_bundle))
            and 'Round 14352' in read(cur_bundle))
if prepared:
    print('prep: the tree already carries the fix (%s -> %s)' % (base_bundle, cur_bundle))
else:
    src = read(base_bundle)
    if src.count(ANCHOR) != 1:
        sys.exit('prep: the raw-key anchor is in %s %d times, expected 1' % (base_bundle, src.count(ANCHOR)))
    write(base_bundle, src.replace(ANCHOR, ADDED, 1))
    subprocess.run(['node', '--check', os.path.join(ROOT, base_bundle)], cwd=ROOT, check=True)
    print('prep: the container and the video format are in the raw-key table')
    for f in sorted(os.listdir(ROOT)):   # a bundle index.html does not name is a leftover prep, and relink refuses to guess
        if BUNDLE_RE.fullmatch(f) and f != base_bundle:
            os.remove(os.path.join(ROOT, f))
            print('prep: removed the bundle index.html does not name: ' + f)
    subprocess.run(['node', 'scripts/vp-relink.cjs', base_bundle], cwd=ROOT, check=True, capture_output=True)
    cur_bundle = BUNDLE_RE.search(read('index.html')).group(0)

note = read(NOTE)
if '## Round 14352 (downloader lane)' not in note:
    section = '''
## Round 14352 (downloader lane): the container and the video format ride the backup

The download card keeps six choices for a person. Five of them were in `VP_RAW_KEYS`, the table the backup exports and the restore writes
back - the audio format, the quality, the tags, the bulk kind and the filename pattern - and two were not: the container a merge lands in
(`vp-dl-merge`) and the video format (`vp-dl-vformat`). Round 8269's standing scan said so on 2026-12-25: Reset all settings cleared both,
and a backup carried neither, so a restore on a new phone silently reset them to the defaults while the four choices beside them came back.

Measured on 2026-12-25 in the page: with `vp-dl-merge` set to `webm` and `vp-dl-vformat` set to `mkv`, the backup written by the export
button carried neither key, and an import on a cleared device left both stores absent.

Two stores stay out on purpose, and the guard holds that line too: `vp-dl-caps` is whether the caption chip is on for this device, and
`vp-dl-task.v1` is a download running right now - work on this device, not a setting to carry to the next one. w20's exemption table in
`tests/round8269-every-reset-setting-rides-the-backup.test.cjs` names both, with those reasons.

Guard: `tests/round14352-the-container-and-the-video-format-ride-the-backup.browser.cjs` seeds the two stores beside a running task, exports,
reads the file, then clears the device and imports the same file: both choices are in the backup and both are back on the device with the
same values, while the cap and the running task appear nowhere in the file. Shown able to fail by taking the two lines back out of
`VP_RAW_KEYS`: the backup carries neither key and the guard fails with "the container rides the backup".
'''
    write(NOTE, note + section)
    idx = read(INDEX)
    m = re.search(r'\| \[downloader\.md\]\(lane-notes/downloader\.md\) \| (\d+) \|', idx)
    write(INDEX, idx[:m.start(1)] + str(int(m.group(1)) + 1) + idx[m.end(1):])
    print('prep: the lane note is added and its index row now says %d' % (int(m.group(1)) + 1))
else:
    print('prep: the lane note is already there')

subprocess.run(['node', 'tests/round373-trcoverage.test.cjs'], cwd=ROOT, check=True)

# rounds/NUMBERS.md is the lander's - it writes the row, and a lane that carries the file rewrites rows other lanes landed after it.
FILES = ['scripts/prep-14352.py', INDEX, NOTE, 'index.html', cur_bundle, 'scripts/bundles.manifest', G]
module = 'scripts/patch-14352.py'
# the deleted bundle goes in the module too, so the gate authorises the removal wholesale instead of auditing every removed line
subprocess.run(['python3', 'scripts/mkpatch.py', module, base] + FILES + [base_bundle], cwd=ROOT, check=True)
print('base ' + base)
print('files ' + ' '.join(FILES))
print('delete ' + base_bundle)
print('patch ' + module)
