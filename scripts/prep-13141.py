#!/usr/bin/env python3
"""Round 13141 (w2): re-apply onto the tree it is given and print the plan land.py's --prep reads.

No fetch, no reset: land.py takes the lock first and hands this the tree at the base the landing chose. Test-only round:
no bundle, no index.html, nothing deleted.

Three guards, one subject: a guard measuring an instrument that moved or restating a rule that moved. None of the three is
an app defect.

9748 posts a duration once and the fake's own tick reports state.duration (60) again, so the app was told 700 and put back
to 60 before the row was read - the guard measured its own post. 12952 restates a 35% zone from before the pad's panels
became halves (the stylesheet draws calc(50% - 12px) and the double-tap boundary is the pad's half). 12925 compares the
wash's width to a rounded half of the pad's border box, when the wash's 50% resolves in the pad's own box.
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
            raise SystemExit('prep: %s: anchor found %d times, expected 1: %r' % (path, s.count(old), old[:80]))
        s = s.replace(old, new)
    open(p, 'w', encoding='utf-8', newline='\n').write(s)
    subprocess.run(['node', '--check', p], check=True)


T9748 = 'tests/round9748-the-youtube-row-names-lines-past-the-end.browser.cjs'
O9748 = """  const setDuration = async (d) => {
    await frame.evaluate((dd) => window.parent.postMessage(JSON.stringify({ event: 'infoDelivery', info: { currentTime: 5, duration: dd, playerState: 1 } }), '*'), d);
    await p.waitForTimeout(900);
  };"""
N9748 = """  // Round 13141 (w2): this posted the duration once, and the fake's own tick reported state.duration (60) again, so the app
  // was told 700 and put back to 60 before the row was read - the guard was measuring its own post, not the app. The fake's
  // state is what its ticks report, so the two are set together and the row is read off a 700 s video on both.
  const setDuration = async (d) => {
    await frame.evaluate((dd) => {
      window.__fakeState.duration = dd;
      window.parent.postMessage(JSON.stringify({ event: 'infoDelivery', info: { currentTime: 5, duration: dd, playerState: 1 } }), '*');
    }, d);
    await p.waitForTimeout(900);
  };"""

T12952 = 'tests/round12952-lane13-the-pad-draws-its-tap-zones.browser.cjs'
O12952a = "  const wantW = before.padW * 0.35 - 8;"
N12952a = ("  // Round 13141 (w2): this restated a rule from before the pad's panels became halves. The stylesheet draws each zone\n"
           "  // as width: calc(50% - 12px) with the panel 8 px in from its edge (app-1, round 12956's #r12956-gp-zones), and the\n"
           "  // double-tap boundary the app uses is the pad's own half (app-1:13705). The guard asks the stylesheet's rule, not 35%.\n"
           "  const wantW = before.padW * 0.5 - 12;")
O12952b = "'and it is the outer third the code uses, not the whole pad: '"
N12952b = "'and it is the half the stylesheet draws (calc(50% - 12px)), not the whole pad: '"

T12925 = 'tests/round12925-lane13-the-pad-flash-shows-which-half.browser.cjs'
O12925a = """    const cs = getComputedStyle(f);
    return { pad: [Math.round(pr.x), Math.round(pr.width)], flash: [Math.round(fr.x), Math.round(fr.width)],"""
N12925a = """    const cs = getComputedStyle(f);
    // Round 13141 (w2): the flash is .gp-flash.left{right:50%}, so its width is half of the box the 50% resolves in -
    // the pad's own padding box - not half of the pad's rounded border box. Measured here: pad 756, padding box 756,
    // flash 376; the slice's 372 was a box of a different width on a loaded machine, so the guard compares the same box.
    const ps = getComputedStyle(pad);
    return { pad: [Math.round(pr.x), Math.round(pr.width)], flash: [Math.round(fr.x), Math.round(fr.width)],
      box: [pad.clientWidth, parseFloat(ps.borderLeftWidth) || 0],"""
O12925b = """  assert.ok(Math.abs(left.flash[1] - left.pad[1] / 2) <= 2, 'and it is half the pad wide, not the whole pad: flash ' + left.flash[1] + 'px, pad ' + left.pad[1] + 'px');
  assert.ok(Math.abs(left.flash[0] - left.pad[0]) <= 2, 'on the left: flash starts at ' + left.flash[0] + ', pad at ' + left.pad[0]);"""
N12925b = """  assert.ok(Math.abs(left.flash[1] - left.box[0] / 2) <= 2, 'and it is half the pad\\'s own box wide (the box the 50% resolves in), not the whole pad: flash ' + left.flash[1] + 'px, half of ' + left.box[0] + 'px');
  assert.ok(Math.abs(left.flash[0] - (left.pad[0] + left.box[1])) <= 2, 'on the left: flash starts at ' + left.flash[0] + ', the pad box at ' + (left.pad[0] + left.box[1]));"""
O12925c = "  assert.ok(Math.abs(right.flash[0] - (right.pad[0] + right.pad[1] / 2)) <= 2, 'starting at the middle of the pad: flash '"
N12925c = "  assert.ok(Math.abs(right.flash[0] - (right.pad[0] + right.box[1] + right.box[0] / 2)) <= 2, 'starting at the middle of the pad\\'s own box: flash '"

edit(T9748, [(O9748, N9748)])
edit(T12952, [(O12952a, N12952a), (O12952b, N12952b)])
edit(T12925, [(O12925a, N12925a), (O12925b, N12925b), (O12925c, N12925c)])
print('prep: the three guards read the instrument the app moves and the rule its stylesheet uses')

NOTE_HEAD = "## Round 13141 (w2): three guards that measured a post, a third and a different box\n"
NOTE = NOTE_HEAD + """
No page change: three guard repairs, the app untouched. One subject - a guard measuring something that was not the app.

**9748** posted `infoDelivery` with `duration: 700` once and then read the row. The fake player's own tick re-reports
`state.duration`, which was still 60, so the app was told 700 and put back to 60 before the row was read: the guard
measured its own post. Red on the tip, exactly: "on a 700 s video the same cue is inside and nothing is claimed:
Subtitles loaded: round9748-past-the-end.srt (2 lines) 1 line starts after the video ends." The repair sets
`window.__fakeState.duration` with the post, so the fake's ticks agree with it, and the comment says which one the guard is
measuring. Green after. This guard prints **no PASS line** on success - exit 0 and the harness banner only - so its green
reads as silence in a log; the harness prints HARNESS-FAIL on a crash, so the verdict is real, but a reader cannot tell a
pass from a crash by the output alone.

**12952** restated a rule from before the pad's panels became halves: it computed `padW * 0.35 - 8` and its message said
"the outer third the code uses". Red on the tip: "365px of 756px". The app draws what its own stylesheet says - each zone is
`width: calc(50% - 12px)` with the panel 8 px in from its edge (app-1, round 12956's `#r12956-gp-zones`) - and the
double-tap boundary it uses is the pad's own half (app-1:13705, `var side = (e.clientX - r.left) < r.width / 2`). The
guard asks the stylesheet's rule now (`padW * 0.5 - 12`) and its message names the rule. Green: "the pad draws two 365px
zones of its 756px, and the double-tap still lands: -10s".

Two sentences about the pad are worth separating here, because one of them is stale and the other is why it misleads
nobody. The comment at app-1:13578 still says "The two outer thirds are the tap zones in the code", which stopped being
true when the panels became halves - a stale sentence in the source, and the next person to read it should fix the comment,
not the app. The brightness swipe zone really is a third (app-1:46311, `x - r.left < r.width / 3`) and its own hint says
"the left third" - but no panel is drawn for that zone, so nothing on screen contradicts it.

**12925** compared the wash's width to a rounded half of the pad's border box. The wash is `.gp-flash.left{right:50%}`, so
its width is half of the box that 50% resolves in - the pad's own padding box. It passes on this box at 377 of 756, and the
slice's 372 against a half of 378 was a box of a different width on a loaded machine, which is what a 6 px gap on a +/-2 px
tolerance looks like. The guard now reads the pad's padding box and its border, compares the wash's left edge to that box
and its width to that box's half, and for the right tap compares the edge to that box's middle. Proved not to be a rubber
stamp by mutating app-1's stylesheet so the left wash stops at 38% instead of the middle: the repaired guard reddens at
"flash 466px, half of 754px". app-1 restored byte-identical (cmp) after the run.

All three repairs are test-only. The mutation for 12925 is in the stylesheet, so a future round that changes the panel rule
will move this guard with it rather than past it.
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

files = [T9748, T12952, T12925, 'docs/lane-notes/w2.md', 'docs/lane-notes.md',
         'scripts/prep-13141.py', 'scripts/land-13141.sh', 'scripts/patch-13141.py']
subprocess.run(['python3', 'scripts/mkpatch.py', 'scripts/patch-13141.py', base] +
               [f for f in files if f != 'scripts/patch-13141.py'], cwd=cwd, check=True)
print('base ' + base)
print('files ' + ' '.join(files))
print('delete')
print('patch scripts/patch-13141.py')
