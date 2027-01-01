#!/usr/bin/env python3
"""Round 15435 (w12): the mutation register gets the two guards the fleet scanner flagged, and both stayed live."""
import subprocess, sys
from pathlib import Path

root = Path(sys.argv[1] if len(sys.argv) > 1 else '.').resolve()
def git(*a):
    return subprocess.check_output(['git', *a], cwd=root, text=True).strip()

NOTE = root / 'docs/guard-health.md'
t = NOTE.read_text(encoding='utf-8')
HEAD = '## Two scanner flags that were false positives, proved by mutation'
SEC = """
## Two scanner flags that were false positives, proved by mutation

The fleet hygiene scanner (w4, `guard-hygiene-scan.py`) names guards that set their own state and then assert it. Run over
this lane it flagged two, and both were tried by mutation before anything was repaired - a flag is a lead, not a finding.

**round10769-a-snooze-that-woke-while-the-app-was-closed-says-so.browser.cjs - live.** The flag is `lib.later`: the guard
writes a row whose snooze ran out into `vp-library.v1` while the app is open, then boots again, then asserts the row's
`until` is 0 and the toast says "A snoozed video is back in Watch later". The seed is the setup, not the claim: the claim is
that the boot wakes the row. Broken subject: the boot wake loop in `app-1.*.js`, `it.snoozeUntil > 0 && it.snoozeUntil <= now`
changed to `< 0`, so no row ever wakes. The guard went red: `the row comes back by itself: [{"id":"laterrow001","until":1798423883620}]`.
Live - it catches the shape it names.

**round14169-the-pad-says-where-brightness-is.browser.cjs - live.** The scanner's second hit is on the sibling
`.test.cjs`, not the browser guard, and it reported line 0: that file asserts source text (`app.includes('prefs.padBright ? T(...)')`)
and writes nothing at all - the phrase is a string it looks for, not a store it seeds. The browser guard was broken anyway:
the pad painter's `prefs.padBright ? T("Swipe up or down: volume (left third: brightness)")` became `false ? ...`. The guard
went red: `with the switch on the pad names the left third as brightness: "Swipe up or down: volumeSwipe left or right: 30s"`.
Live.

**round14328-the-local-file-quality-note-speaks-the-page-language.browser.cjs** was not flagged. Read: it seeds `prefs.lang`,
reloads, then asserts the note's text - the seed-before-boot shape, which the rule allows.

Two shapes the heuristic cannot tell apart, for the next lane: a source-text guard that names a prefs field is not a guard
that writes it, and a `:0` line means the scanner did not localize the hit - do not read it as "the guard writes here".
"""
if HEAD not in t:
    NOTE.write_text(t.rstrip('\n') + '\n' + SEC, encoding='utf-8')
    print('prep: the register carries the two mutation verdicts')

print('base ' + git('rev-parse', 'HEAD'))
print('files docs/guard-health.md scripts/prep-%s.py' % '15435')
