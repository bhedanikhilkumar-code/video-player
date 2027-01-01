#!/usr/bin/env python3
"""Round 14676 (w12): the register carries the refusal, the retry and the calendar-day guards - the edit is in this file."""
import re
import subprocess
import sys
from pathlib import Path

root = Path(sys.argv[1] if len(sys.argv) > 1 else '.').resolve()

def git(*args):
    return subprocess.check_output(['git', *args], cwd=root, text=True).strip()

NOTE = root / 'docs/guard-health.md'
text = NOTE.read_text(encoding='utf-8')
anchor = '| `round14652-a-chapters-store-damaged-in-session-is-copied-before-an-import.browser.cjs`'
if anchor not in text:
    raise SystemExit('prep: the register has no round14652 row to anchor on')
ROWS = [
 "| `round14634-the-last-word-after-a-refused-save-is-not-success.browser.cjs` | live | the refused-save suffix dropped (`note += \" \\u00b7 \" + T(\"not saved: browser storage is full or blocked\")`) | red: \"the last line on screen says the save failed ([\\\"Could not save: browser storage is full or blocked...\\\",\\\"Added 1 video \\u00b7 1 file replaced\\\"])\" |",
 "| `round14637-a-bin-row-says-yesterday-for-a-removal-at-2300-yesterday.browser.cjs` | live | `vpDayDiff8777(Number(b.at))` -> `Math.floor((Date.now() - Number(b.at)) / 86400000)` (elapsed blocks again) | red: \"a removal at 23:00 yesterday read \\\"\\u00b7 today\\\" at 00:30, while every other surface for that moment says yesterday\" |",
 "| `round14649-a-retry-chip-does-not-stand-over-the-new-attempt.browser.cjs` | live | `showPlayerRetry(false)` dropped from the new-attempt path | red: \"the Try again chip of the failed attempt is gone the moment the new attempt starts, not standing over the loading skeleton: {\\\"line\\\":\\\"\\\",\\\"chip\\\":true}\" |",
 "| `round14653-the-empty-search-names-what-the-library-holds.browser.cjs` | live | the empty-search branch `libAnySaved5633()` -> `true` (a library holding no row gets the saved-library line) | red: \"and it names what the library does hold (\\\"Nothing matches. Try another word.\\\")\" |",
 "| `round14655-a-retry-asks-for-the-clip-that-failed.browser.cjs` | live | `window.__vpClipEnd14655 = ... ? endSec : null` -> `= null` | red: \"the retry keeps the end second that failed, so the clip does not play past its end\" |",
]
if 'round14634-the-last-word' not in text:
    i = text.index(anchor)
    j = text.index('\n', i)
    text = text[:j] + '\n' + '\n'.join(ROWS) + text[j:]
NOTE.write_text(text, encoding='utf-8')
print('prep: the register carries five more measured guards')

note = root / 'docs/lane-notes/library.md'
LANE = """## Round 14676 (w12): the retry, the refusal and the calendar day

Five more guards measured the same way, all live: 14634 (the last word after a refused save), 14637 (a bin row removed at
23:00 yesterday says yesterday on the first paint), 14649 (the failed attempt's chip does not stand over the new attempt),
14653 (an empty search names what the library holds), 14655 (a retry asks for the clip's end second). Round 14621 was run
green and not mutated, so it is not in the register - green alone is not a row.

14637 is the useful one: its own comment says the row disagreed with the trim and Watch later rows because it counted elapsed
24-hour blocks while they compared calendar days. The mutation put that arithmetic back and the guard caught the disagreement
at 00:30, which is the hour where the two readings differ.
"""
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
patch = 'scripts/patch-14676.py'
files = ['docs/guard-health.md', 'docs/lane-notes/library.md', 'docs/lane-notes.md', 'scripts/prep-14676.py', patch]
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
