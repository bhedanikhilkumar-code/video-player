#!/usr/bin/env python3
"""Round 14177 (w9-notes): what the moments-and-notes time seam measured, and the one state it could not reach.

Documentation only. Four claims were measured against tests/fake-player-iframe.cjs on 2026-12-25: the marker follows the
player's reported currentTime (42 -> [0:42], 60 -> [1:00], 5 -> [0:06]); the marker matches vp-notes.v1 and survives a
reload with the same video loaded again; a moment saved at t=4 stores {"t":4} and its row sends seekTo [4,true]. The
fourth, the lyrics line-timing following the song, has no state to drive: no fixture carries timed lyrics.
"""
import io
import re

N = '14177'

LANE = """
## Round 14177 (w9): the moments and notes time seam, measured

Four things were measured on 2026-12-25 against `tests/fake-player-iframe.cjs`, which reports the time it is told and records
what the app sends.

The marker follows the player's report: with the player at 42, 60 and 5 s, "add current time" wrote `[0:42]`, `[1:00]` and
`[0:06]`. The marker matches `vp-notes.v1` and comes back after a reload with the same video loaded again (the note is keyed
by video, so a reload without the video shows an empty box and that is not a lie). A moment saved at 4 s stores
`{"t":4,"name":"0:04"}` in `vp-marks.v1`, and clicking its row from 100 s sends `seekTo [4,true]`.

One thing that looks like a lie and is not: the app takes `curTime` from each `infoDelivery` and runs it forward between
reports, so with the player silent for a few seconds a marker names a second the player never reported (`[0:45]` after a
report of 42, `[0:04]` after a stalled report of 42). A real player reports every few hundred milliseconds, so that gap is
the harness's, not the app's - no round for it, by main's call.

Not measured: whether the lyrics line-timing follows the song. `#lyricsBox` is empty for the video the harness can load and
no fixture carries timed lyrics, so there is no state where a line has a time to compare against `currentTime`. That is a
state that was not reached, not a defect, and it is written here as not measured.
"""

COVERAGE = """
## Round 14177 (w9): the moments and notes time seam, measured

Marker follows the player's reported time (42 -> `[0:42]`, 60 -> `[1:00]`, 5 -> `[0:06]`), matches `vp-notes.v1`, and
survives a reload with the video loaded again; a moment stored at t=4 seeks to 4 from 100 s. The app advances `curTime`
between `infoDelivery` reports, so a stale report lets a marker name a second the player never reported - the harness's gap,
not the app's. Lyrics line-timing: **not measured** (no fixture carries timed lyrics, `#lyricsBox` empty for the loadable
video).
"""


def read(p):
    return io.open(p, encoding='utf-8').read()


def write(p, t):
    io.open(p, 'w', encoding='utf-8', newline='\n').write(t)


if __name__ == '__main__':
    lane = read('docs/lane-notes/moments-notes-lyrics.md')
    if '## Round %s (w9)' % N not in lane:
        write('docs/lane-notes/moments-notes-lyrics.md', lane + ('' if lane.endswith('\n') else '\n') + LANE)
    cov = read('docs/lane-notes/coverage.md')
    if '## Round %s (w9)' % N not in cov:
        write('docs/lane-notes/coverage.md', cov + ('' if cov.endswith('\n') else '\n') + COVERAGE)
    idx = read('docs/lane-notes.md')
    for name in ('coverage.md', 'moments-notes-lyrics.md'):
        n = len(re.findall(r'^## ', read('docs/lane-notes/%s' % name), re.M))
        pat = r'(\| \[%s\]\(lane-notes/%s\) \| )\d+( \|)' % (re.escape(name), re.escape(name))
        if not re.search(pat, idx):
            raise SystemExit('round %s: no index row for %s' % (N, name))
        idx = re.sub(pat, lambda m: m.group(1) + str(n) + m.group(2), idx, count=1)
    total = sum(int(x) for x in re.findall(r'^\| \[[^\]]+\]\(lane-notes/[^)]+\) \| (\d+) \|', idx, re.M))
    idx = re.sub(r'The rows above sum to \d+ sections', 'The rows above sum to %d sections' % total, idx, count=1)
    write('docs/lane-notes.md', idx)
    print('applied round %s: lane note, coverage row, index total %d' % (N, total))
