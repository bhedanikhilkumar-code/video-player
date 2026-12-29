#!/usr/bin/env python3
"""Round 13175 (w12): re-apply onto the tree it is given and print the plan land.py's --prep reads.

No fetch, no reset: land.py takes the lock first and hands this the tree at the base the landing chose, then adopts the
base printed here. Five labels that stayed English on a Hindi or Gujarati phone go into the I18N table, so applyLang sets
them on every language pass - the app's own repaint hook fires on a language change, and on a phone whose saved language is
already Hindi no change follows the one boot pass that runs before the pack lands.
"""
import glob as _g, io, os, re, subprocess, sys

root = os.path.abspath(sys.argv[1] if len(sys.argv) > 1 else os.getcwd())


def sh(*a):
    return subprocess.run(a, cwd=root, capture_output=True, text=True)


base = sh('git', 'rev-parse', 'HEAD').stdout.strip()
if not base:
    raise SystemExit('prep: no HEAD in ' + root)
_cands = sorted(_g.glob(os.path.join(root, 'app-1.*.js')))
if len(_cands) != 1:
    raise SystemExit('prep: expected one app-1 bundle, found %r' % _cands)
P = _cands[0]
# The bundle this landing DELETES is the one the base carries, not whatever the tree holds now: on a second run the tree
# already carries the relinked name, and a plan that deleted that would delete the bundle it just committed.
_at_base = [x for x in sh('git', 'ls-tree', '--name-only', base).stdout.split()
            if re.match(r'app-1\.[0-9a-f]{10}\.js$', x)]
if len(_at_base) != 1:
    raise SystemExit('prep: expected one app-1 bundle at the base %s, found %r' % (base[:8], _at_base))
oldname = _at_base[0]
s = io.open(P, encoding='utf-8').read()
MARK = '// Round __N__ (w12): five labels that index.html wrote in English'
already = MARK in s
if already:
    print('prep: the I18N rows are already on this tree')
else:
    ROWS = [
        ("#cleanLinkBtn", "Clean link", "\u0932\u093f\u0902\u0915 \u0938\u093e\u092b\u093c \u0915\u0930\u0947\u0902",
         "\u0ab2\u0abf\u0a82\u0a95 \u0ab8\u0abe\u0aab \u0a95\u0ab0\u0acb"),
        ("#frameSkelText", "Loading video...", "\u0935\u0940\u0921\u093f\u092f\u094b \u0932\u094b\u0921 \u0939\u094b \u0930\u0939\u093e \u0939\u0948...",
         "\u0ab5\u0ac0\u0aa1\u0abf\u0aaf\u0acb \u0ab2\u0acb\u0aa1 \u0aa5\u0a88 \u0ab0\u0ab9\u0acd\u0aaf\u0ac1\u0a82 \u0a9b\u0ac7..."),
        ("#greetH296", "Welcome back", "\u0935\u093e\u092a\u0938\u0940 \u092a\u0930 \u0938\u094d\u0935\u093e\u0917\u0924 \u0939\u0948",
         "\u0aaa\u0abe\u0a9b\u0abe \u0a86\u0ab5\u0acd\u0aaf\u0abe"),
        ("#greetResumeBtn296", "\u25b6 Pick up where you left off", "\u25b6 \u091c\u0939\u093e\u0901 \u091b\u094b\u0921\u093c\u093e \u0925\u093e \u0935\u0939\u093e\u0901 \u0938\u0947 \u091a\u0932\u093e\u090f\u0902",
         "\u25b6 \u0a9c\u0acd\u0aaf\u0abe\u0a82 \u0a9b\u0acb\u0aa1\u0acd\u0aaf\u0ac1\u0a82 \u0ab9\u0aa4\u0ac1\u0a82 \u0aa4\u0acd\u0aaf\u0abe\u0a82\u0aa5\u0ac0 \u0a9a\u0ab2\u0abe\u0ab5\u0acb"),
        ("#playerSkipBtn541", "\u23ed Play next in queue", "\u23ed \u0915\u0924\u093e\u0930 \u092e\u0947\u0902 \u0905\u0917\u0932\u093e \u091a\u0932\u093e\u090f\u0902",
         "\u23ed \u0a95\u0aa4\u0abe\u0ab0\u0aae\u0abe\u0a82 \u0a86\u0a97\u0ab3\u0aa8\u0ac1\u0a82 \u0a9a\u0ab2\u0abe\u0ab5\u0acb"),
    ]


    def js(s):
        return '"' + s.replace('\\', '\\\\').replace('"', '\\"') + '"'

    rows_src = ''.join('    %s\n' % MARK if i == 0 else '' for i in range(1)) + ''.join(
        '    [%s, %s, %s],\n' % (js(sel), js(en), js(hi)) for sel, en, hi, gu in ROWS)
    gu_src = ''.join('    %s: %s,\n' % (js(sel), js(gu)) for sel, en, hi, gu in ROWS)

    i = s.find('var I18N = [')
    if i < 0:
        sys.exit('no I18N table in app-1')
    j = s.find('\n  ];', i)
    if j < 0:
        sys.exit('could not find the end of the I18N table')
    s = s[:j + 1] + rows_src + s[j + 1:]

    k = s.find('I18N_GU = {')
    if k < 0:
        sys.exit('no I18N_GU map in app-1')
    m = s.find('};', k)
    if m < 0:
        sys.exit('could not find the end of I18N_GU')
    tail = s[:m].rstrip()
    sep = '' if tail.endswith(',') or tail.endswith('{') else ',\n'
    s = s[:m] + sep + gu_src.rstrip(',\n') + s[m:]

    io.open(P, 'w', encoding='utf-8', newline='').write(s)
    print('%d I18N rows and %d I18N_GU entries added for round 13175' % (len(ROWS), len(ROWS)))

# the bundle is renamed and relinked, so its name is known only after this runs
if already:
    newname = os.path.basename(P)
    print('prep: the bundle is already relinked (%s)' % oldname)
else:
    r = sh('node', 'scripts/vp-relink.cjs', oldname)
    if r.returncode != 0:
        raise SystemExit('prep: vp-relink failed: ' + (r.stdout + r.stderr).strip()[-400:])
    m = re.search(r'renamed\s+(\S+)\s*->\s*(\S+)\s+and relinked', r.stdout)
    if not m:
        raise SystemExit('prep: could not read the new bundle name from vp-relink: ' + r.stdout.strip()[-300:])
    newname = m.group(2)

NOTE = """# Hindi and Gujarati coverage

How complete the two translations are, measured rather than assumed; the mechanism that left five labels English on a Hindi
phone; and the way to measure this again.

At the tip this was measured on (2026-12-21, 1433483d) the surface is **complete in both directions**: not one string is
translated in Hindi and left English in Gujarati, or the other way round. That was checked over all 4,190 `T()` keys and all
4,887 rendered strings - text nodes, `aria-label`, `title`, `placeholder` and `alt` - by rendering en, hi and gu and comparing
the three. Read that as a measurement with a date on it, not as a guarantee: re-run the steps at the end rather than trusting
this sentence, because a new label added tomorrow is English in both until someone gives it rows.

## What is translated, measured by rendering (2026-12-21)

The app translates two ways: `T()` at the point a string is written, and the `I18N` table that `applyLang` re-applies on every
language pass. Counting `T()` keys that had no `TR_MSG` row said 179 keys were untranslated, and that number was wrong twice
over. Translations arrive in a language pack that `Object.assign`s into `TR_MSG` at load, so a key with no inline row is not a
missing translation. And reading keys out of the source text without decoding their `\\uXXXX` escapes compares an escape against
a real key, so every emoji-prefixed label looked untranslated.

Measured by rendering instead - boot in en, hi and gu, wait for the pack to land, and compare what `T()` returns - there are
4,190 keys and four untranslated: `...`, `<1%`, `BPM` and `YouTube`. The same pass answers the other question, which is the one
that matters more to a reader: keys where Hindi is translated and Gujarati falls back to English, 0; the reverse, 0. A rendered diff of every text node and every aria-label,
title and placeholder found 1,855 strings on the first screen, sixteen English in all three, and those sixteen are the app's
own name, PiP, three storage key names (`vp-prefs.v1`, `vp-tips.v1`, `vp-tour.v1`) and example placeholders such as `5:20` and
`https://site.com/video-link`. With the collapsed panels opened as well, 47 strings stayed English; after removing key names
(Ctrl+V, Page Up, Esc), units (12 kHz, -1 dBFS, 24 fps), formats (WebM, PNG) and the preset name Nightcore, five real
sentences were left. One-sided holes in the same diff: 0 in each direction, over 4,887 strings in en, 4,890 in hi and 4,894 in
gu. A raw count reads 209 English-in-both until the `<style>` and `<script>` bodies are dropped - a leaf-text walk collects
them, and they are code, not words a person reads.

## The five labels, and the mechanism that kept them English (2026-12-21)

"Clean link", "Loading video...", "Welcome back", "Pick up where you left off" and "Play next in queue" all already had rows in
`TR_MSG` with both translations. What was missing was the pass that applies them, and the mechanism is worth naming because it
is easy to re-introduce: the app's own repaint hook, `window.__relang`, fires on a language **change**. On a phone whose saved
language is already Hindi, boot applies that language once, before the pack has landed, and no change follows - so a label
painted by that early pass stays English until the person switches language by hand. Four of the five are painted that way
(`paint296` for the greeting and its resume button, `paintSkip541` for the queue chip, and the loading skeleton). The fifth,
`#cleanLinkBtn`, is static HTML in `index.html` with no `T()` call at all.

They go in the `I18N` table, which `applyLang` re-applies on every pass, with their Gujarati rows in `I18N_GU`. A label that
must repaint after the pack lands belongs there rather than in a one-off `__relang` push.

Measured and deliberately not changed here:

- The placeholder example `0:00 Intro / 1:23 Chorus` is English on a Hindi phone. It is an example of chapter syntax rather than
  a label, so it wants its own small round rather than a fold-in.
- `#playerYtBtn`, the Now playing card's "Open on YouTube" chip on a permanent error, holds English in the DOM on a Hindi
  phone, but it is not the same fault as the five: its show path sets the text through `T()` every time it is shown
  (`showPlayerYt`), and a `__relang` hook repaints it while it is visible, so it corrects itself whenever it appears. The only
  window where a person could see it English is a permanent error landing between boot and the pack. No row, no round: the
  app already repaints this one.

## How to measure this again

1. Boot the app three times - en, hi, gu - by writing the saved language into `localStorage['vp-prefs.v1'].lang` and reloading.
   The pack arrives asynchronously, so wait for it: `T('Pause') !== 'Pause'` is the signal, not a fixed delay.
2. For the `T()` surface, compare what `T()` returns for every key in all three languages, and sort both ways: English in
   both, and English in one only. The second is the worse defect - a Gujarati reader seeing English where the Hindi reader does
   not - and a check that only looks for "English in both" misses it. Do not compare source text against `TR_MSG` - see the 179
   mistake above.
3. For the surface that never goes through `T()`, diff the rendered DOM: every text node, plus every `aria-label`, `title` and
   `placeholder`, in all three languages. Open the collapsed panels first, or the diff only covers the first screen.
4. Sort what is left into deliberate and real before touching anything: key names a person types, units, formats, product and
   preset names are deliberate. What remains is sentences.
5. Prove a fix by rendering, not by reading: assert that the key has a row in both languages, that the rendered string differs
   from English in hi and gu, and that the English rendering is unchanged. Red before, green after.

**For the next lane: the prep's delete line.** A bundle round's prep names the bundle it replaces, and that name has to come
from the base - `git ls-tree <base>` - never from the tree the prep is about to change. A prep that reads the tree names the
bundle it has just relinked, so on its second run it plans to delete the round's own output; and land.py runs the prep again
under its lock, so the gate would pass and the landing would destroy what it had just committed. Measured here: the first
version of this round's prep read the tree and did exactly that, and the only reason it was caught is that the prep was run
three times and the delete line compared. Everything a prep does has to survive that: the language rows, the relink, the note.
Run it three times, not two, and read the delete line every time.

**Devanagari, for the next lane writing Hindi by hand.** U+095E (precomposed फ़) followed by U+093C (nukta) is what a
Devanagari keyboard emits for फ़, and it is the exact sequence round8806-no-invalid-devanagari-nukta refuses: the letter
already carries the mark, so the second one is a doubled nukta a reader sees as a fault. Write U+092B U+093C (फ followed by
the nukta) instead. Measured here: the first version of this round's "Clean link" row used the keyboard sequence, passed
node --check, and was caught by that guard in the landing sample rather than by anyone reading it - which is the guard
working exactly as intended.
"""

note_path = os.path.join(root, 'docs/lane-notes/coverage.md')
if os.path.exists(note_path) and NOTE.splitlines()[0] in io.open(note_path, encoding='utf-8').read():
    print('prep: coverage.md already carries this note')
else:
    io.open(note_path, 'w', encoding='utf-8', newline='\n').write(NOTE)
    print('prep: wrote docs/lane-notes/coverage.md')

sections = len(re.findall(r'^## ', io.open(note_path, encoding='utf-8').read(), re.M))
index = os.path.join(root, 'docs/lane-notes.md')
body = io.open(index, encoding='utf-8').read()
row = re.search(r'^\| \[coverage\.md\]\(lane-notes/coverage\.md\) \| (\d+) \|', body, re.M)
if row:
    if int(row.group(1)) == sections:
        print('prep: the coverage.md row already states %d sections' % sections)
    else:
        body = body[:row.start(1)] + str(sections) + body[row.end(1):]
        print('prep: the coverage.md row now states %d sections (was %s)' % (sections, row.group(1)))
else:
    newrow = ('| [coverage.md](lane-notes/coverage.md) | %d | Hindi and Gujarati coverage: what is translated, how it was '
              'measured, the mechanism that kept five labels English, and the way to measure it again. |\n' % sections)
    anchor = '| --- | --- | --- |\n'
    at = body.find(anchor)
    if at < 0:
        raise SystemExit('prep: docs/lane-notes.md has no table header')
    body = body[:at + len(anchor)] + newrow + body[at + len(anchor):]
    print('prep: added the coverage.md row with %d sections' % sections)

rows = [int(x) for x in re.findall(r'^\| \[[^\]]+\]\(lane-notes/[^)]+\) \| (\d+) \|', body, re.M)]
tot = re.search(r'sum to (\d+) sections', body, re.M)
if not tot:
    raise SystemExit('prep: the index total sentence is missing from docs/lane-notes.md')
if int(tot.group(1)) != sum(rows):
    body = body[:tot.start(1)] + str(sum(rows)) + body[tot.end(1):]
    print('prep: the index total now says %d, the sum of the rows (was %s)' % (sum(rows), tot.group(1)))
io.open(index, 'w', encoding='utf-8', newline='\n').write(body)

files = ['index.html', newname, 'tests/round13175-five-labels-never-translated.browser.cjs',
         'scripts/patch-13175.py', 'scripts/bundles.manifest',
         'docs/lane-notes/coverage.md', 'docs/lane-notes.md',
         'scripts/prep-13175.py', 'scripts/land-13175.sh']
mk = sh('python3', 'scripts/mkpatch.py', 'scripts/patch-13175.py', base,
        *[f for f in files if f != 'scripts/patch-13175.py'], oldname)  # the deleted bundle too: without its pair the gate audits every removed line of it
if mk.returncode != 0:
    raise SystemExit('prep: mkpatch failed: ' + (mk.stdout + mk.stderr).strip()[-400:])
print('base ' + base)
print('files ' + ' '.join(files))
print('delete ' + oldname)
print('patch scripts/patch-13175.py')
