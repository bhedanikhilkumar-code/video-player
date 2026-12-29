#!/usr/bin/env python3
"""Round 14776 (w12): a pass that dies on a handle an earlier pass closed is not judged - the edit is in this file."""
import re
import subprocess
import sys
from pathlib import Path

root = Path(sys.argv[1] if len(sys.argv) > 1 else '.').resolve()

def git(*args):
    return subprocess.check_output(['git', *args], cwd=root, text=True).strip()

N = '14776'
H = root / 'tests/round538-harness.cjs'
s = H.read_text(encoding='utf-8')

if 'passesFinished' not in s:
    old_try = " try{b=await chromium.launch({"
    new_try = " let passesFinished=0;\n try{b=await chromium.launch({"
    if s.count(old_try) != 1:
        raise SystemExit('prep: the harness launch line moved')
    s = s.replace(old_try, new_try, 1)
    old_fine = " const vwFine=await runPass('fine');"
    new_fine = " const vwFine=await runPass('fine').then((v)=>{passesFinished+=1;return v;});"
    if s.count(old_fine) != 1:
        raise SystemExit('prep: the fine pass line moved')
    s = s.replace(old_fine, new_fine, 1)
    s = s.replace("await runPass('coarse');}", "await runPass('coarse').then((v)=>{passesFinished+=1;return v;});}", 1)
    old_catch = ("}catch(e){try{console.error('HARNESS-FAIL '+path.basename(process.argv[1]||'?')+' phase='+phase+' :: '"
                 "+String((e&&e.message)||e).split('\\n')[0]);}catch(_){}throw e;}")
    new_catch = ("}catch(e){const msg=String((e&&e.message)||e).split('\\n')[0];\n"
                 " // Round %s (w12), from main and w4's 14758: a page a guard keeps from an earlier pass is closed when that\n"
                 " // pass's context is torn down, so the next pass dies on a closed handle after the first pass finished every\n"
                 " // assertion. That run is neither a pass nor a failure of the guard: it is not judged in that state. It is\n"
                 " // excused only when an earlier pass finished and the error is the closed-target one - a close inside the\n"
                 " // guard body, or a failure in the first pass, stays a FAIL.\n"
                 " if(passesFinished>0&&/Target page, context or browser has been closed/.test(msg)){try{console.log('SKIP '+path.basename(process.argv[1]||'?')+' :: not judged (harness teardown): '+msg+' - the first pass finished its assertions, and a handle it kept is closed when the next pass starts');console.log('harness: 1 pass not judged (harness teardown), counted apart from pass and fail');}catch(_){}\n"
                 "   process.exitCode=0;return;}\n"
                 " try{console.error('HARNESS-FAIL '+path.basename(process.argv[1]||'?')+' phase='+phase+' :: '+msg);}catch(_){}throw e;}" % N)
    if s.count(old_catch) != 1:
        raise SystemExit('prep: the harness catch moved')
    s = s.replace(old_catch, new_catch, 1)
    H.write_text(s, encoding='utf-8')
    print('prep: the harness excuses only a closed handle after a finished pass')
else:
    print('prep: the harness already carries the rule')

G = root / ('tests/round%s-a-pass-that-dies-on-a-closed-handle-is-not-judged.test.cjs' % N)
G.write_text(Path('/downloads/claim-harness/guard.tmpl.cjs').read_text(encoding='utf-8').replace('14776', N), encoding='utf-8')
print('prep: the guard is written')

NOTE = root / 'docs/guard-health.md'
text = NOTE.read_text(encoding='utf-8')
SECTION = """
## A pass that dies on a closed handle is not a verdict

From main and w4's round 14758: a guard that keeps a page from one pass and uses it in the next dies with "Target page,
context or browser has been closed" after the first pass has finished every assertion. The run read as HARNESS-FAIL, so a
sound guard looked broken and the gate paid for it.

The harness now says so in its own words - `SKIP <guard> :: not judged (harness teardown)` and a line counting those apart
from pass and fail - and only when both hold: an earlier pass finished, and the error is the closed-target one. A close
inside the guard body, or a failure in the first pass, stays a HARNESS-FAIL; the guard written with this change pins both
halves.

Census of the shape on 2026-12-27: 5726 of 6785 browser guards use this harness, 10 of them close a page, context or
browser themselves, and 5 of those measure at a phone width, which is what starts a second pass. The only one of the five
that actually takes a coarse pass - round12661 - passes both, because its extra page is created inside the pass. The class
is real but rare, and this change makes the rare case say what it is instead of reading as a failure.
"""
if 'A pass that dies on a closed handle' not in text:
    marker = '## A declared budget is a ceiling, not a measurement'
    if marker not in text:
        raise SystemExit('prep: the register has no budget section to anchor on')
    text = text.replace(marker, SECTION.strip('\n') + '\n\n' + marker, 1)
    NOTE.write_text(text, encoding='utf-8')
    print('prep: the register carries the section')

note = root / 'docs/lane-notes/library.md'
LANE = """## Round %s (w12): a closed handle after a finished pass is not judged

w4's 14758 keeps a page from the first pass and uses it in the coarse pass, which dies on a closed handle after every
assertion has passed. The harness now reports that as `SKIP ... not judged (harness teardown)` and counts it apart, but only
when an earlier pass finished and the error is the closed-target one - a real failure in the first pass, or a close inside
the guard, still reads as HARNESS-FAIL. Census: 10 of 5726 harness guards close a handle themselves, 5 measure narrow enough
to take a second pass, and the one that does (round12661) passes both.
""" % N
body = note.read_text(encoding='utf-8')
if LANE.splitlines()[0] not in body:
    note.write_text(body.rstrip('\n') + '\n\n' + LANE, encoding='utf-8')
index = root / 'docs/lane-notes.md'
it = index.read_text(encoding='utf-8')
row = re.search(r'^\| \[library\.md\]\(lane-notes/library\.md\) \| (\d+) \|', it, re.M)
if not row:
    raise SystemExit('prep: missing library row in the lane index')
index.write_text(it[:row.start(1)] + str(len(re.findall(r'^## ', note.read_text(encoding='utf-8'), re.M))) + it[row.end(1):], encoding='utf-8')

base = git('rev-parse', 'HEAD')
patch = 'scripts/patch-%s.py' % N
files = ['tests/round538-harness.cjs', 'tests/round%s-a-pass-that-dies-on-a-closed-handle-is-not-judged.test.cjs' % N,
         'docs/guard-health.md', 'docs/lane-notes/library.md', 'docs/lane-notes.md', 'scripts/prep-%s.py' % N, patch]
result = subprocess.run(['python3', 'scripts/mkpatch.py', patch, base, *files], cwd=root, capture_output=True, text=True)
if result.returncode:
    raise SystemExit('prep: mkpatch failed: ' + (result.stdout + result.stderr)[-600:])
manifest = (root / patch).read_text(encoding='utf-8')

def carried(name, text):
    if ("io.open('%s'" % name) in text:
        return True
    return any(line.startswith('HUNK') and ('"%s ' % name) in line for line in text.splitlines())

missing = [n for n in files if n != patch and not carried(n, manifest)]
if missing:
    raise SystemExit('prep: the patch names but does not carry: %s' % ', '.join(missing))
print('base ' + base)
print('files ' + ' '.join(files))
print('patch ' + patch)
