#!/usr/bin/env python3
"""Round 16240 (w12): round9229 waits for the language switch instead of timing it."""
import subprocess, sys
from pathlib import Path
root = Path(sys.argv[1] if len(sys.argv) > 1 else '.').resolve()
def git(*a):
    return subprocess.check_output(['git', *a], cwd=root, text=True).strip()

G = root / 'tests/round9229-a-line-dropped-at-load-is-named.browser.cjs'
s = G.read_text(encoding='utf8')
OLD = """  const hi = await p.evaluate(async () => {
    window.__vpSetLangOnce && window.__vpSetLangOnce('hi');
    await new Promise((r) => setTimeout(r, 700));
    return (document.getElementById('subMsg314') || {}).textContent || '';
  });"""
NEW = """  const hi = await p.evaluate(async () => {
    window.__vpSetLangOnce && window.__vpSetLangOnce('hi');
    // Round 16240 (w12): this waited a flat 700 ms for the switch, and on a loaded box the line was still English at 700 ms
    // and rebuilt in Hindi by 1500 ms. It waits for the rebuild itself now - the language is hi and the line carries
    // Devanagari - for up to six seconds, so a slow box is slow rather than red.
    const dev = /[\\u0900-\\u097f]/;
    for (let i = 0; i < 120; i++) {
      const t = (document.getElementById('subMsg314') || {}).textContent || '';
      if (document.documentElement.lang === 'hi' && dev.test(t)) return t;
      await new Promise((r) => setTimeout(r, 50));
    }
    return (document.getElementById('subMsg314') || {}).textContent || '';
  });"""
if OLD in s:
    G.write_text(s.replace(OLD, NEW), encoding='utf8')
    print('prep: 9229 waits for the switch')

NOTE = root / 'docs/guard-health.md'
d = NOTE.read_text(encoding='utf8')
HEAD = "## The row I got wrong: round9229 was the guard's, not the app's"
SEC = """
## The row I got wrong: round9229 was the guard's, not the app's

The section above this one said round9229's Hindi failure was the app's. It was mine, and the correction matters more than
the fix: the guard switched language and waited a flat 700 ms, and the measurement behind "not a timing artefact" was a
copy that waited for `document.documentElement.lang === 'hi'` and then 1.2 s - not long enough either.

Measured again, printing the page's own state after the switch: at 1500 ms the line is Hindi -

```
{"lang":"hi","packs":0,"text":"सबटाइटल लोड हुई: bad.vtt (1 लाइन) 1 लाइन खत्म होने से पहले ही शुरू होती है. 1 लाइन में कोई टेक्स्ट नहीं है."}
```

- and `packs: 0` says the Hindi rows that rebuild it come from the bundle, not from a language pack the guard's server
cannot serve. The app rebuilds the line on a language switch; the guard gave it 700 ms to do it.

It waits for the rebuild now (language is `hi` and the line carries Devanagari, up to six seconds) and passes twice in a
row. The guard is still toothless-checked: with `dropNote9229`'s "1 line ends before it starts." hard-coded to English in
`app-5` (one occurrence), the rebuilt line keeps the English fragment and the guard fails on it -

```
a language switch rebuilds the line in Hindi ("सबटाइटल लोड हुई: bad.vtt (1 लाइन) 1 line ends before it starts. 1 लाइन में ...")
```

So the fix made the guard measure the app rather than the box, and it did not make it pass.

The lesson is the one this register keeps paying for: a fixed wait in a guard measures the box it ran on, and a red that
comes from a fixed wait is a claim about the box until the guard is run with the wait replaced by the signal. I read it as
an app defect and wrote that down; the next person should not inherit that.
"""
if HEAD not in d:
    NOTE.write_text(d.rstrip('\n') + '\n' + SEC, encoding='utf8')
    print('prep: the register corrects the row')
dirty = [f for f in git('diff', '--name-only', 'HEAD').splitlines() if f]
plan = sorted(set(dirty + ['docs/guard-health.md',
                           'tests/round9229-a-line-dropped-at-load-is-named.browser.cjs',
                           'scripts/prep-16240.py']))
print('base ' + git('rev-parse', 'HEAD'))
print('files ' + ' '.join(plan))
