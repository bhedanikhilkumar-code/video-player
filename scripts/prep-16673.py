#!/usr/bin/env python3
"""Round 16673 (w12): a bundle round for "Rewind on resume" on the local-file path.

The app modules are bundles: their name carries the first ten hex of their own sha1, index.html names the file, and
scripts/bundles.manifest lists the pair. A round that changes a bundle writes it under a new hash, deletes the old file and
patches index.html's script tag - an in-place edit is refused by the lander, because a whole-file copy that drops a line is
indistinguishable from a stale copy.

Run by land.py through --prep: it resets to VP_BASE, builds the new bundle from that tree, and prints the plan.
"""
import glob
import hashlib
import io
import os
import re
import subprocess
import sys

MARK = 'window.__vpPosUsable8215(t, lenR8812)'
GUARD = 'tests/round16673-a-file-resume-rewinds-and-undo-returns-the-exact-place.browser.cjs'
REG = 'docs/guard-health.md'
MANIFEST = 'scripts/bundles.manifest'
INDEX = 'index.html'

OLD = """      if (lenR8812 && window.__vpPosUsable8215(t, lenR8812)) {
        vid.currentTime = t;"""
NEW = """      if (lenR8812 && window.__vpPosUsable8215(t, lenR8812)) {
        /* Round 16673 (w12): "Rewind on resume" (vp-rewback.v1, 5 / 10 / 30 s) was honoured on the YouTube and library
           paths only. A local file resumed through the Continue-watching card started at the exact second even with 5 s
           chosen - measured: left at 20.0 s, rewback 5, the same file back at 20.00. The file path rewinds now, when the
           place is at least 20 s in, and the Undo goes to the exact place instead of the start, which is the control that
           makes the rewind safe. */
        var rw279 = 0;
        if (typeof t === "number" && isFinite(t) && t >= 20 && typeof window.__vpRewBack279 === "function") {
          var pick279 = Number(window.__vpRewBack279());
          if (isFinite(pick279) && pick279 > 0) rw279 = Math.min(t, pick279);
        }
        var at279 = Math.max(0, t - rw279);
        vid.currentTime = t;
        if (rw279 > 0) vid.currentTime = at279;"""
OLD2 = """          toastUndo(T("Back at {t} - the place you left this file.").replace("{t}", lfmt(t)), function () { try { vid.currentTime = 0; } catch (e) {} }, T("Back at the start"));"""
NEW2 = """          toastUndo(T("Back at {t} - the place you left this file.").replace("{t}", lfmt(at279)), function () { try { vid.currentTime = t; } catch (e) {} }, T("Undo"));"""

GUARD_SRC = '// GUARD-BUDGET: 90 s - three resume cycles on one page (a file left at 8 s, at 20 s, and one Undo), measured 46 s alone\n// on this box on 2026-12-31.\n//\n// Round @N@ (w12, timers lane): "Rewind on resume" (vp-rewback.v1, chips 5s / 10s / 30s, default 10) promises that a\n// half-watched video comes back a few seconds early. It was honoured on the YouTube id and library paths only, so a local\n// file resumed through the Continue-watching card started at the exact second with 5 s chosen - measured on the base:\n// left at 20.0 s, the same file back at 20.00. The file path rewinds now, when the place is 20 s in or more, and the\n// note\'s Undo goes to the exact place instead of the start.\n//\n// Three cases, all on the app\'s own store: a place under the 20 s threshold comes back exact, a place past it comes back\n// the chosen number of seconds early, and the Undo takes the person to the exact place they left.\nconst assert = require(\'node:assert/strict\');\nconst run = require(\'./round445-harness.cjs\');\n\nrun(async ({ p, boot, pick, files }) => {\n  await boot();\n  const setRew = (n) => p.evaluate((n) => localStorage.setItem(\'vp-rewback.v1\', String(n)), n);\n  const near = (got, want, what) => assert.ok(Math.abs(got - want) <= 1.5,\n    what + \': expected about \' + want + \' s, read \' + got);\n\n  const resume = async () => {\n    await p.reload({ waitUntil: \'domcontentloaded\' });\n    await p.waitForFunction(() => window.__vpMainOk325 && window.__vpLocalQueue443, null, { timeout: 60000 });\n    await pick([files[0]]);\n    await p.waitForTimeout(1200);\n    return p.evaluate(() => ({\n      t: +(document.querySelector(\'#lpVideo\').currentTime || 0).toFixed(2),\n      undo: !!document.querySelector(\'#vpToast .vp-undo\'),\n      toast: ((document.getElementById(\'vpToast\') || {}).textContent || \'\').replace(/\\s+/g, \' \').trim()\n    }));\n  };\n  const leaveAt = async (sec) => {\n    await pick([files[0]]);\n    await p.evaluate((s) => { const v = document.querySelector(\'#lpVideo\'); v.currentTime = s; v.play(); }, sec);\n    await p.waitForTimeout(2200);\n    await p.evaluate(() => document.querySelector(\'#lpVideo\').pause());\n    await p.waitForTimeout(1800);\n    const store = await p.evaluate(() => localStorage.getItem(\'vp-lp-pos.v1\'));\n    assert.ok(store && /"t":/.test(store), \'the app saved a place to resume from: \' + String(store).slice(0, 160));\n    return store;\n  };\n\n  // A place under the threshold comes back exact: 8 s left, 5 s chosen, still 8 s.\n  await setRew(5);\n  await leaveAt(8);\n  const small = await resume();\n  near(small.t, 8, \'a place under 20 s comes back where it was\');\n\n  // A place past the threshold comes back the chosen number of seconds early: 20 s left, 5 s chosen, 15 s.\n  await leaveAt(20);\n  const back = await resume();\n  near(back.t, 15, \'a place past 20 s comes back 5 s early with 5 s chosen\');\n  assert.match(back.toast, /Back at 0:15/, \'the note names the place it actually came back to: \' + back.toast);\n\n  // The Undo takes the person to the exact place they left.\n  assert.equal(back.undo, true, \'the note offers the Undo: \' + back.toast);\n  await p.evaluate(() => document.querySelector(\'#vpToast .vp-undo\').click());\n  await p.waitForTimeout(400);\n  const after = await p.evaluate(() => +document.querySelector(\'#lpVideo\').currentTime.toFixed(2));\n  near(after, 20, \'the Undo returns the exact place\');\n\n  console.log(\'PASS a file resume rewinds by the chosen seconds, a short place stays exact, and the Undo returns the exact place\');\n});\n'

ROW = """
## "Rewind on resume" did nothing for a local file

The setting promises that a half-watched video comes back a few seconds early: chips 5s / 10s / 30s in `vp-rewback.v1`,
default 10, and `resumeStart()` returns the saved place minus that number when the place is 20 s in or more. It is called
from two places - the Continue-watching card's Go for a YouTube id, and the library's previous-item path - and from nowhere on
the path a local file takes. A file's card opens the file picker and leaves the record alone (round 15006, so cancelling
loses nothing), and the picker's own restore was exact. Measured on the base: rewback 5, played to 20.0 s, paused, reloaded,
picked the same file, and it came back at 20.00 with the note "Back at 0:20 - the place you left this file".

The file path rewinds now, under the same 20 s rule, and the note's Undo goes to the exact place the person left instead of
the start - the rewind is only safe because that Undo is there. The note names the place it actually came back to.

`round@N@-a-file-resume-rewinds-and-undo-returns-the-exact-place` measures the three cases: a place under 20 s comes back
exact (8 s, 5 s chosen, still 8 s), a place past it comes back the chosen seconds early (20 s, 5 s chosen, 15 s), and the Undo
returns the exact place (20 s). It passes in 46 s and declares 90 s. Red-first: on the base tree it fails on the second case
with "expected about 15 s, read 20".
"""


def run(*args):
    return subprocess.run(list(args), capture_output=True, text=True).stdout.strip()


def main():
    base_env = os.environ.get('VP_BASE')
    if base_env:
        subprocess.run(['git', 'reset', '--hard', '--quiet', base_env], check=True)
    base = run('git', 'rev-parse', 'HEAD')

    mods = [f for f in sorted(glob.glob('app-*.js')) if MARK in io.open(f, encoding='utf-8', errors='replace').read()]
    if len(mods) != 1:
        sys.exit('prep: the resume block is in %d app modules (%s)' % (len(mods), ', '.join(mods)))
    old = mods[0]
    src = io.open(old, encoding='utf-8').read()

    if 'var rw279 = 0;' in src:
        new = old          # already this round's tree
        data = src.encode('utf-8')
    else:
        if src.count(OLD) != 1 or src.count(OLD2) != 1:
            sys.exit('prep: the resume block is not the shape this round rewrites (%d, %d)' % (src.count(OLD), src.count(OLD2)))
        out = src.replace(OLD, NEW, 1).replace(OLD2, NEW2, 1)
        data = out.encode('utf-8')
        new = 'app-%s.%s.js' % (old.split('.')[0].split('-')[1], hashlib.sha1(data).hexdigest()[:10])
        io.open(new, 'wb').write(data)
        if new != old and os.path.exists(old):
            os.remove(old)

    if new != old:
        man = io.open(MANIFEST, encoding='utf-8').read()
        man = re.sub(r'^%s .*$' % re.escape(old), '%s %s' % (new, new.split('.')[-2]), man, flags=re.M)
        io.open(MANIFEST, 'w', encoding='utf-8').write(man)
        html = io.open(INDEX, encoding='utf-8').read()
        html = html.replace('<script src="%s"></script>' % old, '<script src="%s"></script>' % new)
        io.open(INDEX, 'w', encoding='utf-8').write(html)

    if not os.path.exists(GUARD):
        io.open(GUARD, 'w', encoding='utf-8').write(GUARD_SRC)
    reg = io.open(REG, encoding='utf-8').read()
    if 'did nothing for a local file' not in reg:
        io.open(REG, 'w', encoding='utf-8').write(reg.rstrip('\n') + '\n' + ROW)

    files = [INDEX, MANIFEST, new, GUARD, REG, 'scripts/prep-16673.py']
    files = [f for f in dict.fromkeys(files) if os.path.exists(f)]
    # The module declares the deletion's hash pair, so the gate has the authorisation it asks for; the removed name goes in
    # the list for exactly that reason, not because the tree still holds it.
    declared = files + ([old] if old != new else [])
    mod = 'scripts/patch-module-16673.py'
    subprocess.run([sys.executable, 'scripts/mkpatch.py', mod, base] + declared, check=True,
                   stdout=subprocess.DEVNULL)
    print('base ' + base)
    print('files ' + ' '.join(files))
    print('delete ' + (old if old != new else ''))
    print('patch ' + mod)
    print('prep: bundle %s -> %s (%d bytes)' % (old, new, len(data)))


if __name__ == '__main__':
    main()
