#!/usr/bin/env python3
"""Round 13139 (w2): re-apply onto the tree it is given and print the plan land.py's --prep reads.

No fetch, no reset: land.py takes the lock first and hands this the tree at the base the landing chose, then adopts the
base printed here. Test-only round: no bundle, no index.html, nothing deleted.

The two guards, and why they are one round: both read an instrument that moved under them, and neither is an app defect.

round10131-the-still-watching-timeout-answers-itself read the link box for "which video is in the player". The box keeps
what the person typed and the app only fills it when it is empty, so after the queue moved on it still held the first
video: measured on the tip, the box read dQw4w9WgXcQ while the only youtube frame was embed/aqz-KE-bpKQ. The guard is
red on the tip for that reason and the app is right.

round9868-the-up-next-countdown-keeps-its-own-time measured the countdown with a band around the first frame the bar was
SEEN, so the band carried the bar's paint lag and one 150 ms sampling step: on a loaded box a correct app read 4350 ms
against a floor of 4400. The band is replaced by the app's own clock - the advance is measured from the first sample that
carries the app's own "Next in 1s".
"""
import os, re, subprocess, sys

cwd = os.path.abspath(sys.argv[1] if len(sys.argv) > 1 else os.getcwd())
run = lambda c: subprocess.run(c, cwd=cwd, check=True, capture_output=True, text=True).stdout.strip()
base = run(['git', 'rev-parse', 'HEAD'])


def edit(path, pairs):
    p = os.path.join(cwd, path)
    s = open(p, encoding='utf-8').read()
    for old, new in pairs:
        if new and new in s:
            continue
        if s.count(old) != 1:
            raise SystemExit('prep: %s: the anchor was found %d times, expected 1: %r' % (path, s.count(old), old[:90]))
        s = s.replace(old, new)
    open(p, 'w', encoding='utf-8', newline='\n').write(s)
    subprocess.run(['node', '--check', p], check=True)


T10131 = 'tests/round10131-the-still-watching-timeout-answers-itself.browser.cjs'
H10131 = ("// the video that ended.\n")
N10131 = H10131 + (
    "// Round 13139 (w2): the last assertion read the link box and called the app wrong. The box keeps what the person typed and\n"
    "// is only filled when it is empty, so it still held the first video after the player had moved to the second: measured on\n"
    "// the tip, the box read dQw4w9WgXcQ while the only youtube frame was embed/aqz-KE-bpKQ. The player's own frame is what\n"
    "// says which video is loaded (the reading round 9868 and round 12762 use), and the sentence is unchanged.\n")
L10131 = "        link: (document.querySelector('#url, #linkInput, input[type=\"url\"]') || {}).value || '',"
NL10131 = ("        // Round 13139 (w2): the player's frame, not the link box. See the header.\n"
           "        frame: [...document.querySelectorAll('iframe')].map((x) => x.src).filter((x) => /youtube/.test(x)).pop() || '',")
A10131 = "    assert.match(after.link, /aqz-KE/, 'and nothing plays after it (' + after.link + ')');"
NA10131 = ("    assert.match(after.frame, /aqz-KE/, 'and nothing plays after it - the player is still on the video that ended (' + after.frame + ')');")

T9868 = 'tests/round9868-the-up-next-countdown-keeps-its-own-time.browser.cjs'
H9868 = "// change: 3s bar at 0.6 s, next frame at 4.2 s, labels 3, 2, 1; 5s and Off behave the same way they always did.\n"
N9868 = H9868 + (
    "// Round 13139 (w2): the band under the 3s and 5s cases was measured from the first frame the bar was SEEN, so it carried\n"
    "// the bar's own paint lag and one 150 ms sampling step, and a correct app read 4350 ms against a floor of 4400 on a loaded\n"
    "// box. The app's own clock is the honest instrument: the countdown prints \"Next in 1s\" and the next link comes one second\n"
    "// later. Measured on the tip from the first sample carrying that label: 3s 1050 ms, 5s 900 ms, so the window is 600-1400 ms\n"
    "// either way round the app's own second - the sampling step plus room, not a number fitted to one observation.\n")
R9868 = ("      const firstBar = trace.find((x) => x.bar);\n"
         "      const advance = trace.find((x) => /aqz-KE/.test(x.link));\n"
         "      const labels =")
NR9868 = ("      const firstBar = trace.find((x) => x.bar);\n"
          "      const advance = trace.find((x) => /aqz-KE/.test(x.link));\n"
          "      // Round 13139 (w2): the app's own last second, not the first frame the bar was seen - see the header.\n"
          "      const lastSecond = trace.find((x) => String(x.label).startsWith('Next in 1s: '));\n"
          "      const labels =")
B9868 = ("      return { firstBar, advance, labels };")
NB9868 = ("      return { firstBar, advance, lastSecond, labels };")
W9868 = ("      const waited = r.advance.ms - r.firstBar.ms;\n"
         "      assert.ok(waited > (secs - 0.6) * 1000 && waited < (secs + 1.5) * 1000,\n"
         "        secs + 's: the next video starts about that many seconds later, not more and not less (' + waited + ' ms)');")
NW9868 = ("      assert.ok(r.lastSecond, secs + 's: the countdown prints its own last second (' + JSON.stringify(r.labels) + ')');\n"
          "      const waited = r.advance.ms - r.lastSecond.ms;\n"
          "      assert.ok(waited >= 600 && waited <= 1400,\n"
          "        secs + 's: the next video starts about one second after the app says \"Next in 1s\", not more and not less (' + waited + ' ms)');")

edit(T10131, [(H10131, N10131), (L10131, NL10131), (A10131, NA10131)])
edit(T9868, [(H9868, N9868), (R9868, NR9868), (B9868, NB9868), (W9868, NW9868)])
print('prep: both guards read the instrument the app actually moves')

NOTE_HEAD = "## Round 13139 (w2): the two guards the slice found read what the app does\n"
NOTE = NOTE_HEAD + """
Not a page change: this round repairs two guards and the app is untouched. They are one round because they are one fault -
a guard reading an instrument that moved under it.

**round10131** asked the link box which video the player had. The box keeps what the person typed and the app fills it only
when it is empty, so it still held the first video after the queue had moved to the second. Measured on the tip with the
fake player, check set to 2: `#linkInput` = `...watch?v=dQw4w9WgXcQ` while the only youtube frame was
`embed/aqz-KE-bpKQ`, and the assertion failed on `actual 'https://www.youtube.com/watch?v=dQw4w9WgXcQ'`. It reads the
frame now (the reading round 9868 and 12762 use) and the sentence is unchanged: the frame still names the video that
ended, so nothing played after it.

**round9868** measured the countdown from the first frame the bar was SEEN, with a floor of `(secs - 0.6) * 1000`. On a
loaded box a correct app read 4350 ms against a floor of 4400 - fifty milliseconds, on a band that carried the bar's own
paint lag plus one 150 ms sampling step. The band is gone: the advance is measured from the first sample carrying the app's
own "Next in 1s", and required within 600-1400 ms of it. Measured on the tip: 3s 1050 ms, 5s 900 ms.

Proved by mutation, on a throwaway copy of app-1, restored and byte-identical after each run:
- bar painted 650 ms after the countdown starts (the instrument's start late, the app right): the old band reddens at 3s
  with "2100 ms", the repaired guard passes. This is the observed failure reproduced.
- the queue advancing on the same tick that prints "Next in 1s" (the app early): the repaired guard reddens at 0 ms.
- ticks at 700 ms: the repaired guard passes, because 700 is inside 600-1400. Said plainly rather than hidden: the window
  is coarser than one second by the sampling step, and a 700 ms countdown is inside it.

Two things measured while looking for the round's subject, kept here so the next lane does not walk them again:
- The local player's **Repeat all** at the end of a file holds, the half w2.md line 856 says was never measured. 8 s file,
  seek to 6.6 s: with "Repeat all: on" the file restarted (currentTime 1.37, playing); with it off it stopped at 8.00,
  ended. A guard for it is worth a round; it is not a defect.
- The sheet's **sc8** parenthetical "?: show or hide this list (with no video open)" is false with a YouTube video open -
  the overlay opens and closes there too; only a device file blocks it (index.html:6562-6570, round 5539), and sc45
  already tells the person what ? does in that state. That is round 13140's subject, not this one.

**What this round's landing had to carry, for the next lane**: a `BASEFILE` line for `docs/lane-notes.md` is not enough
when a lane note grows a section. `lane_note_row_problems` in land.py wants the index row raised AND `docs/lane-notes.md`
in the landing's own file list carrying the new count, so the prep edits that row itself (199 -> 200 here) and the module
authors the change. A prep that declares the file and does not change it is refused at the finish, which is the expensive
end of a window.
"""
note = os.path.join(cwd, 'docs/lane-notes/w2.md')
have = open(note, encoding='utf-8').read()
if NOTE_HEAD in have:
    print('prep: w2.md already carries this section')
else:
    open(note, 'w', encoding='utf-8', newline='\n').write(have.rstrip('\n') + '\n\n' + NOTE)
    print('prep: appended the section to docs/lane-notes/w2.md')

index = os.path.join(cwd, 'docs/lane-notes.md')
n = len(re.findall(r'^## ', open(note, encoding='utf-8').read(), re.M))
body = open(index, encoding='utf-8').read()
row = re.search(r'^(\| \[w2\.md\]\(lane-notes/w2\.md\) \| )(\d+)( \|.*)$', body, re.M)
if not row:
    raise SystemExit('prep: docs/lane-notes.md has no w2 row to raise')
if int(row.group(2)) == n:
    print('prep: the w2 row already states %d sections' % n)
else:
    body = body[:row.start(2)] + str(n) + body[row.end(2):]
    open(index, 'w', encoding='utf-8', newline='\n').write(body)
    print('prep: the w2 row now states %d sections (was %s)' % (n, row.group(2)))

files = [T10131, T9868, 'docs/lane-notes/w2.md', 'docs/lane-notes.md',
         'scripts/prep-13139.py', 'scripts/land-13139.sh', 'scripts/patch-13139.py']
subprocess.run(['python3', 'scripts/mkpatch.py', 'scripts/patch-13139.py', base] +
               [f for f in files if f != 'scripts/patch-13139.py'], cwd=cwd, check=True)
print('base ' + base)
print('files ' + ' '.join(files))
# Round 13139: nothing is deleted, so no delete line is printed at all - land.py reads a 'delete none' line as a path named
# 'none' and asks GitHub to delete it, which aborted this landing at 21:32 with 'A path was requested for deletion which does
# not exist as of commit oid 196ef7e4'. A plan with no deletions says nothing.
print('patch scripts/patch-13139.py')
