#!/usr/bin/env python3
"""Round 16138 (w12): a mutation measures only when it lands in the file the sentence comes from."""
import subprocess, sys
from pathlib import Path
root = Path(sys.argv[1] if len(sys.argv) > 1 else '.').resolve()
def git(*a):
    return subprocess.check_output(['git', *a], cwd=root, text=True).strip()

NOTE = root / 'docs/guard-health.md'
d = NOTE.read_text(encoding='utf8')
HEAD = '## The sentence\'s source file decides whether a mutation measures anything'
SEC = """
## The sentence's source file decides whether a mutation measures anything

Measured on the tip while asking which of the service-worker guards are blind. Mutating the read-back sentence inside
`app-1` left `round12657-the-note-comes-back-when-the-reload-could-not` green, which reads as a blind guard. It is not one.
In English that sentence never comes from a bundle: `index.html`'s own inline read-back passes it -
`tellNewer12528("This page is still on the old version - the new one did not load. Try Reload now again in a minute.")` -
and the copy in `app-1` is the translation table's key, used for the Hindi and Gujarati lines. An instrumented copy of the
guard printed what the page actually loaded after its reload: the bundle it fetched carried the mutation (the mutated
sentence present, the original absent, 10,260,517 bytes), the page had no service worker controlling it, and the shell
cache was `vp-shell-v36`. So the mutation did reach the page; the guard stayed green because the sentence it reads is
passed by the document.

The same mistake made four other guards look blind. Measured one at a time, with the occurrence count printed first:

| guard | mutated file | count | colour |
| --- | --- | --- | --- |
| round12657 the note comes back | index.html | 1 | red |
| round12799 the note waits for the connection | index.html | 1 | red (its wait for the sentence times out) |
| round12557 the reload does not claim the device file came back | index.html | 1 | red (same wait) |
| round12787 the note comes back when the person returns | index.html | 1 | red (same wait) |
| round12962 one sentence one action | index.html | 1 | red (the note's text is no longer the sentence it expects) |
| round12870 the page's own check tries again | index.html | 1 | red (the same sentence) |
| round12812 the note names why the reload did not work | app-1 | 1 | red |
| round14377 | app-1 | 6 | red |
| round14963 the readiness line names the file that is missing | app-1 | 4 | red |

Every guard in that table notices the sentence it reads. None of them is blind to the bundle, and the earlier green
verdicts were measurements of the wrong file. The rule for the next audit: print the mutation's occurrence count, and
confirm the mutated file is the one the app reads that sentence from - for the update note that means `index.html` for the
English sentence and `app-1` for the table that translates it - before reading the guard's colour. A guard that stays
green under a mutation in the file the sentence is read from is a finding; one that stays green under a mutation somewhere
else is a measurement of nothing.
"""
if HEAD not in d:
    NOTE.write_text(d.rstrip('\n') + '\n' + SEC, encoding='utf8')
    print('prep: the register carries the mutation rule')

L = root / 'docs/lane-notes.md'
s = L.read_text(encoding='utf8')
LHEAD = '## A mutation lands in the file the sentence comes from, or it measures nothing'
LSEC = """
## A mutation lands in the file the sentence comes from, or it measures nothing

Round 16138, w12. A guard that pins a user-facing sentence can be fed that sentence from three places: the page's own inline
script in `index.html`, an app bundle's translation table, or the service worker. Mutating the wrong one leaves the guard
green and the green says nothing about the guard. Two verdicts were drawn wrong this way in one sitting before the
instrumented run settled it.

So: grep the sentence across `index.html`, `sw.js` and `app-*.js` and mutate the copy the app actually reads (for English
the document's inline script wins over the bundle's table), print the mutation's occurrence count, and - when the colour
is surprising - print what the page fetched for its own script src after boot (`hasMut` true, `hasOrig` false) plus
`navigator.serviceWorker.controller` and `caches.keys()`. A green with the mutation in the right file is the finding; a
green with the mutation anywhere else is a measurement of nothing.
"""
if LHEAD not in s:
    L.write_text(s.rstrip('\n') + '\n' + LSEC, encoding='utf8')
    print('prep: the lane notes carry the rule')

dirty = [f for f in git('diff', '--name-only', 'HEAD').splitlines() if f]
plan = sorted(set(dirty + ['docs/guard-health.md', 'docs/lane-notes.md', 'scripts/prep-16138.py']))
print('base ' + git('rev-parse', 'HEAD'))
print('files ' + ' '.join(plan))
