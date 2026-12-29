#!/usr/bin/env python3
"""Round 16232 (w12): round12970 reads the sentence the app paints now, and round9229 is named as the app's."""
import subprocess, sys
from pathlib import Path
root = Path(sys.argv[1] if len(sys.argv) > 1 else '.').resolve()
def git(*a):
    return subprocess.check_output(['git', *a], cwd=root, text=True).strip()

G = root / 'tests/round12970-the-offline-copy-is-ready-only-when-it-is.browser.cjs'
s = G.read_text(encoding='utf8')
OLD = r"/^Offline copy incomplete: \d+ of \d+ app files saved - use Repair offline app\.$/"
NEW = r"/^Offline copy incomplete: \d+ of \d+ app files saved - use Repair offline app\.(?: Missing from the copy: .+)?$/"
if OLD in s:
    s = s.replace(OLD, NEW)
    G.write_text(s, encoding='utf8')
    print('prep: 12970 accepts the clause round 14963 added')

NOTE = root / 'docs/guard-health.md'
d = NOTE.read_text(encoding='utf8')
HEAD = '## Two guards red on a clean main, and only one of them was the guard'
SEC = """
## Two guards red on a clean main, and only one of them was the guard

Both came in as inherited reds - a landing's gate saw them fail on the base, so neither was that landing's fault. Measured
alone on a clean tip they fail for different reasons, and the difference decides who owns each one.

**round12970-the-offline-copy-is-ready-only-when-it-is was the guard's.** Its broken-copy assertion demanded the sentence
end right after "use Repair offline app." (`...app\\.$/`), and round 14963 appended the file that is missing:

```
Offline copy incomplete: 10 of 11 app files saved - use Repair offline app. Missing from the copy: app-1.00a6e25316.js.
```

The guard reads the app's sentence, so it reads the whole of it now: the clause 14963 added is allowed for and still
required to be the only thing after the sentence. Green after the repair, and still red when the sentence it reads is
broken - the same mutation the cache pass used on it ("Offline copy ready" rewritten in `app-1`, four occurrences).

**round9229-a-line-dropped-at-load-is-named is the app's.** Its last check switches the page to Hindi and asks that the
subtitle line be rebuilt in Hindi; it fails with the English line still on screen:

```
a language switch rebuilds the line in Hindi ("Subtitles loaded: bad.vtt (1 line) 1 line ends before it starts. 1 line has no text.")
```

Not a timing artefact: a copy of the guard that waits for `document.documentElement.lang === 'hi'` and then 1.2 s fails
the same way, and the Hindi pack does carry the row ("1 line has no text." -> "1 लाइन में कोई टेक्स्ट नहीं है."). So the
translation exists and the message is not being rebuilt through it. That is the app's to fix, and this round does not
touch it - the row stays open with the measurement above, for whoever owns the subtitle line.
"""
if HEAD not in d:
    NOTE.write_text(d.rstrip('\n') + '\n' + SEC, encoding='utf8')
    print('prep: the register separates the guard from the app')
dirty = [f for f in git('diff', '--name-only', 'HEAD').splitlines() if f]
plan = sorted(set(dirty + ['docs/guard-health.md',
                           'tests/round12970-the-offline-copy-is-ready-only-when-it-is.browser.cjs',
                           'scripts/prep-16232.py']))
print('base ' + git('rev-parse', 'HEAD'))
print('files ' + ' '.join(plan))
