#!/usr/bin/env python3
"""Round 13721 (w12): the settings audit's method, its two probe notes and its closing line, into the lane notes.

A documentation round: it appends one section to docs/lane-notes/launching.md and keeps the index count right. Nothing a person
using the player can see changes, so no package.json and no tag.
"""
import io, json, os, re, subprocess, sys

root = os.path.abspath(sys.argv[1] if len(sys.argv) > 1 else os.getcwd())


def sh(*a):
    return subprocess.run(a, cwd=root, capture_output=True, text=True)


r0 = sh('git', 'fetch', '--quiet', 'origin', '+refs/heads/main:refs/remotes/origin/main')
if r0.returncode != 0:
    raise SystemExit('prep: could not fetch origin/main: ' + (r0.stdout + r0.stderr).strip()[-300:])
r0 = sh('git', 'reset', '--hard', '--quiet', 'origin/main')
if r0.returncode != 0:
    raise SystemExit('prep: could not reset to origin/main: ' + (r0.stdout + r0.stderr).strip()[-300:])
base = sh('git', 'rev-parse', 'HEAD').stdout.strip()
if not base:
    raise SystemExit('prep: no HEAD in ' + root)

SECTION = '## The settings audit: how to measure a control, and two things that cost three passes (2026-12-23)\n\nEvery control in the settings card was turned on from the app\'s own booted page and measured, rather than read. The method\nthat worked, and the two traps that wasted passes, are worth more than the list.\n\n**What counts as a measurement.** Boot the tree the app is, drive the control the way a person drives it, and compare the\npage before and after on the things a person can see: which elements exist, what classes they carry, `html`/`body` class,\n`document.title`, and the visible text length. Take a baseline pair first with nothing toggled - the playing page updates\n`#seek` every frame and animates its own cards, and a diff that counts that noise as an effect is how a probe reports a change\nthat the control did not make. Where the app names its own layer (`.vpFin`, `.vpOrbs`, `html.settle-paused`, `.vpVwaves`),\nassert on that layer: a screenshot at the right instant is a worse witness than the node itself.\n\n**Two elements to measure, not the ones their names suggest.**\n- The frame is `#frameBox`. `#player` on this page is an 836 x 21146 scroll container whose box starts at `y = -10138`, so any\n  geometry taken from it - a centre, a corner, a point for `elementFromPoint` - is off-screen and answers null. Three passes\n  went into that: a cursor probe reported "nothing under the pointer" and a settle probe reported "no layer" for the same\n  reason.\n- A pause is `#playBtn` (aria-label "Pause"). Space takes the app out of `vp-playing` but sets only `settle-pop`; the paused\n  class `settle-paused` arrives on `#playBtn` alone. A probe that pressed Space concluded the cinema-settle layer was unwired\n  when it was the keyboard shortcut that does not produce the state.\n\n**The audit\'s closing line.** All twelve controls that were in question were measured, and every one of them does what its\nlabel promises, in the state its label names:\n\n- autoPause: a pause command on tab hide, none with it off.\n- autoResume: a play on return, only with it on, after an auto-pause.\n- hideCur: `cursor:none` on the frame\'s 100 nodes, none with it off.\n- warnClose: the page\'s beforeunload is prevented only with it on.\n- backNav: Back returns to the previous video instead of leaving the page.\n- vwave: `DIV.vpVwaves` and its ripples on a volume change.\n- wave: `theme-xfade` and `.fx-ripple` on the theme press.\n- finChk: `.vpFin` with 14 sparks and the ribbon, absent with it off.\n- settle: `html.settle-paused` on the app\'s own pause.\n- tapRip: a `span.vpTapRip` from a document pointerdown, none with it off.\n- scomet: `div.vpSeekComet` with its dust while the pointer is down on `#seek`, no box with it off.\n- orbs: `.vpOrbs.ob-show` with seven orbs - but only after the video has been paused for 45 seconds, which is the app\'s own\n  timer, not a defect in the layer. A person who turns it on, pauses, and looks will see nothing and conclude it is broken.\n  The label says "soft lights drift over a paused video" and nothing about a minute of stillness, so the label is what needs\n  changing, not the layer.\n\ntabTime is not in that list only because it was never in question: it works while a video plays (the title reads\n`▶ 0:54 left - <title>`), and a report that it does nothing is a report about the idle state.\n'

note_path = os.path.join(root, 'docs/lane-notes/launching.md')
have = io.open(note_path, encoding='utf-8').read() if os.path.exists(note_path) else ''
head_line = SECTION.strip().splitlines()[0]
if head_line in have:
    print('prep: launching.md already carries this section')
else:
    io.open(note_path, 'w', encoding='utf-8', newline='\n').write(have.rstrip('\n') + '\n' + SECTION)
    print('prep: appended the section to docs/lane-notes/launching.md')

sections = len(re.findall(r'^## ', io.open(note_path, encoding='utf-8').read(), re.M))
index = os.path.join(root, 'docs/lane-notes.md')
body = io.open(index, encoding='utf-8').read()
row = re.search(r'^\| \[launching\.md\]\(lane-notes/launching\.md\) \| (\d+) \|', body, re.M)
if row:
    if int(row.group(1)) == sections:
        print('prep: the launching.md row already states %d sections' % sections)
    else:
        body = body[:row.start(1)] + str(sections) + body[row.end(1):]
        print('prep: the launching.md row now states %d sections (was %s)' % (sections, row.group(1)))
else:
    raise SystemExit('prep: docs/lane-notes.md has no row for launching.md, and this round does not create one')
rows = [int(x) for x in re.findall(r'^\| \[[^\]]+\]\(lane-notes/[^)]+\) \| (\d+) \|', body, re.M)]
tot = re.search(r'sum to (\d+) sections', body, re.M)
if not tot:
    raise SystemExit('prep: the index total sentence is missing from docs/lane-notes.md')
if int(tot.group(1)) != sum(rows):
    body = body[:tot.start(1)] + str(sum(rows)) + body[tot.end(1):]
    print('prep: the index total now says %d, the sum of the rows (was %s)' % (sum(rows), tot.group(1)))
io.open(index, 'w', encoding='utf-8', newline='\n').write(body)

print('prep: this round is tooling (lane notes only), so it declares no version and cuts no tag')

files = ['scripts/patch-13721.py', 'docs/lane-notes/launching.md', 'docs/lane-notes.md',
         'scripts/prep-13721.py', 'scripts/land-13721.sh']
mk = sh('python3', 'scripts/mkpatch.py', 'scripts/patch-13721.py', base,
        *[f for f in files if f != 'scripts/patch-13721.py'])
if mk.returncode != 0:
    raise SystemExit('prep: mkpatch failed: ' + (mk.stdout + mk.stderr).strip()[-400:])
print('base ' + base)
print('files ' + ' '.join(files))
print('patch scripts/patch-13721.py')
