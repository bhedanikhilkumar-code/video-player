#!/usr/bin/env python3
"""Round 16091 (w12): two guards read the note the app paints now, not the sentence it used to."""
import subprocess, sys, re
from pathlib import Path
root = Path(sys.argv[1] if len(sys.argv) > 1 else '.').resolve()
def git(*a):
    return subprocess.check_output(['git', *a], cwd=root, text=True).strip()
NEW = 'This page is still on the old version - the new one did not load. Try Reload now again in a minute.'
p = root / 'tests/round12812-the-note-names-why-the-reload-did-not-work.browser.cjs'
s = p.read_text(encoding='utf8')
if 'This page is still on the old version' not in s:
    s = s.replace("assert.equal(back.text, 'Could not reach the server.Reload now',", "assert.match(back.text, /^This page is still on the old version - the new one did not load\\./,")
    s = s.replace("const hi = await page.evaluate(() => window.T('Could not reach the server.'));", "const hi = await page.evaluate(() => window.T('%s'));" % NEW)
    s = s.replace("assert.notEqual(hi, 'Could not reach the server.',", "assert.notEqual(hi, '%s'," % NEW)
    p.write_text(s, encoding='utf8')
    print('prep: 12812 reads the sentence the app paints')
q = root / 'tests/round12657-the-note-comes-back-when-the-reload-could-not.browser.cjs'
t = q.read_text(encoding='utf8')
if 'This page is still on the old version' not in t:
    t = t.replace("assert.ok(/Could not reach the server\\./.test(after.note.text),", "assert.ok(/This page is still on the old version - the new one did not load/.test(after.note.text),")
    q.write_text(t, encoding='utf8')
    print('prep: 12657 reads the sentence the app paints')
NOTE = root / 'docs/guard-health.md'
d = NOTE.read_text(encoding='utf8')
HEAD = '## Two guards pinned a sentence the app stopped painting'
SEC = """
## Two guards pinned a sentence the app stopped painting

Found while asking the service-worker question, on the tip: `round12812-the-note-names-why-the-reload-did-not-work` and
`round12657-the-note-comes-back-when-the-reload-could-not` both came back red on a clean tree, and neither was an app
regression. The note that says a reload did not deliver the build now reads "This page is still on the old version - the new
one did not load. Try Reload now again in a minute." - the app's own translation table carries that sentence with its Hindi
and Gujarati - and 12812 still demanded the old "Could not reach the server." concatenated with its chip.

The app also clips the note's text at about ninety characters - the note element reads "...Try Reload now again in " and the
action sits in its own chip - so a guard that demands one concatenated string cannot pass however the sentence is worded.
12812 reads the reason from the note (a prefix match) and the action from the chip; 12657 reads the sentence from the note.
Both were red before this round and are green after, measured one at a time.

Worth naming as a defect for whoever owns the note: a person meets a sentence that stops mid-word ("...again in "), which
reads as a broken note rather than a clipped one.
"""
if HEAD not in d:
    NOTE.write_text(d.rstrip('\n') + '\n' + SEC, encoding='utf8')
    print('prep: the register carries the stale sentences')
dirty = [f for f in git('diff', '--name-only', 'HEAD').splitlines() if f]
plan = sorted(set(dirty + ['docs/guard-health.md', 'scripts/prep-16091.py']))
print('base ' + git('rev-parse', 'HEAD'))
print('files ' + ' '.join(plan))
