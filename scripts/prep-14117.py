#!/usr/bin/env python3
"""Round 14117 (downloader): the shelf guard reads the cap the shelf declares, not the sentence 13732 replaced.

Re-runnable on purpose: land.py runs this inside the landing lock when main has moved under the round, so every step checks the
tree first and does nothing when its change is already there.

    python3 scripts/prep-14117.py [ROOT]

Prints, last: the base sha, the exact paths the commit carries, and the module path.
"""
import os
import re
import subprocess
import sys

ROOT = os.path.abspath(sys.argv[1] if len(sys.argv) > 1 else '.')
N = '14117'
G = 'tests/round10508-the-shelf-count-names-a-real-size-and-twenty-is-the-limit.browser.cjs'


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


# 1. the guard reads the shelf's own cap instead of pinning the generic sentence
t = read(G)
if 'the shelf declares ' not in t:
    t = once(t, """    assert.equal(refused.status.includes('within the shelf limits'), true, 'the refusal must say the shelf limits are why: ' + JSON.stringify(refused.status));""",
             """    // Round 14117 (downloader): the refusal must say why the file was not saved, and since round 13732 the way it says that is
    // to name the limit it refused for - the file count here - rather than the generic "within the shelf limits". This guard pinned
    // that phrase, so it went red on main for a sentence that had been made better on purpose. It reads the cap off the shelf's own
    // intro line now, so the number in the refusal and the number the shelf promises move together.
    const cap = await page.evaluate(() => {
      const m = (document.getElementById('offlineShelf432').textContent || '').match(/Up to (\\d+) files/);
      return m ? m[1] : '';
    });
    assert.equal(cap !== '', true, 'the shelf must declare its own file cap: ' + JSON.stringify(await shelf(page)));
    assert.equal(refused.status.includes('holds ' + cap + ' files at most'), true,
      'the refusal must name the file cap it refused for (the shelf declares ' + cap + '): ' + JSON.stringify(refused.status));""",
             'the shelf guard: the refusal names the cap')
    t = once(t, """// The guards, shown able to fail, by name, both measured: put the megabytes-only rounding back in the count line and
// assertion B fails with "0.0 MB" for a shelf holding kilobytes; raise the shelf's own cap (old.length >= 20 to
// old.length >= 21) and the twenty-first file is accepted, so the not-saved assertion fails with "Saved: 1".""",
             """// The guards, shown able to fail, by name, all measured: put the megabytes-only rounding back in the count line and
// assertion B fails with "0.0 MB" for a shelf holding kilobytes; raise the shelf's own cap (old.length >= 20 to
// old.length >= 21) and the twenty-first file is accepted, so the not-saved assertion fails with "Saved: 1"; and answer the
// twenty-first file with the generic "within the shelf limits" instead of naming the cap (round 14117) and the refusal
// assertion fails with the sentence it actually got.""", 'the shelf guard: the header')
    write(G, t)
    print('prep: %s reads the cap the shelf declares' % G)
else:
    print('prep: %s already reads the cap' % G)

# 2. the lane note, the index row
note = read('docs/lane-notes/downloader.md')
if '## Round 14117 (downloader lane)' not in note:
    section = '''
## Round 14117 (downloader lane): the shelf guard pinned a sentence another lane had improved

`tests/round10508-the-shelf-count-names-a-real-size-and-twenty-is-the-limit` came out of w14's round 10508, where the twenty-first file
was refused with "... within the shelf limits". Round 13732 (w11) replaced that sentence on purpose, because a person refused a file
past the 20-file cap was being told to work out which of three limits they had hit. The refusal now reads "The shelf holds 20 files at
most and it already holds 20. Remove a copy and try again. Originals are unchanged."

The guard kept looking for the old phrase, so it has been red on main since 13732 landed: not the shelf misbehaving, the guard reading
a string the app moved on from. Measured on main c145547a - red at "the refusal must say the shelf limits are why", with the status
line the app really prints in the message.

It reads the cap off the shelf's own intro line now ("Up to 20 files, 100 MB each and 250 MB total.") and requires the refusal to name
that number, so the assertion still measures what 10508 was about - the count limit refuses and says so - and it follows the sentence
if the sentence moves again. 13732 covers the 250 MB total and the 100 MB per-file cap; the 20-file count is this guard's, and stays
covered.

Shown able to fail: with the cap branch answering the generic "within the shelf limits" instead of naming the cap, the guard fails on
the refusal assertion; restored, it passes.

Tooling round: a guard and a note, no app code, no version.
'''
    write('docs/lane-notes/downloader.md', note + section)
    idx = read('docs/lane-notes.md')
    m = re.search(r'\| \[downloader\.md\]\(lane-notes/downloader\.md\) \| (\d+) \|', idx)
    idx = idx[:m.start(1)] + str(int(m.group(1)) + 1) + idx[m.end(1):]
    write('docs/lane-notes.md', idx)
    print('prep: the lane note is added and its index row now says %d' % (int(m.group(1)) + 1))
else:
    print('prep: the lane note is already there')

# 3. the plan - a tooling round
FILES = ['rounds/NUMBERS.md', 'scripts/prep-14117.py', 'docs/lane-notes.md', 'docs/lane-notes/downloader.md', G]
base = subprocess.run(['git', 'rev-parse', 'HEAD'], cwd=ROOT, capture_output=True, text=True).stdout.strip()
module = 'scripts/patch-14117.py'
subprocess.run(['python3', 'scripts/mkpatch.py', '--declarations-only', 'rounds/NUMBERS.md', module, base] + FILES + ['rounds/NUMBERS.md'],
               cwd=ROOT, check=True)
print('base ' + base)
print('files ' + ' '.join(FILES))
print('delete ')
print('patch ' + module)
