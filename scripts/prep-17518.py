#!/usr/bin/env python3
"""Round 17518 (w13): round14064 measures the page instead of racing it.

Two faults in that guard, both of them the guard's, not the app's.

1. The mutation self-check planted a control whose name dropped its visible words and then looked for it later. The
   Label-in-Name pass folds that control on its next flush - measured: flagged immediately after the injection, and 900 ms
   later its name read "Save changes - Store the draft", which is not a violation - so the check ran after the app had
   fixed the thing it planted and reported "the guard did not see it" on a page where the guard was working. It is checked
   in the same turn now, and the app folding it afterwards is asserted too, because that is what the pass is for.

2. After switching language it measured 800 ms later. The app folds names on its own 250 ms flush, so on a loaded box the
   guard could catch the page mid-pass. It waits for the count to stop moving instead: the same answer twice, 200 ms apart,
   up to six seconds.

Together these are what hid a real Label-in-Name gap for a word split across spans: the three bitrate chips showed "128k"
and named themselves "MP3 quality 128 kbps". That gap is closed in round 17515, and with 17515 in the tree this guard
passes in both languages - 1212 controls measured in each, 294 overridden names, 0 mismatched - so it lands after 17515.

Run as: python3 scripts/prep-17518.py [tree]
"""
import os
import subprocess
import sys

cwd = os.path.abspath(sys.argv[1] if len(sys.argv) > 1 else os.getcwd())
GUARD = 'tests/round14064-the-name-keeps-the-words-the-row-shows.browser.cjs'
PREP = 'scripts/prep-17518.py'
MARK = 'Round 17518 (w13): this self-check was racing the app'
GUARD_TEXT = '// Round 14064 (w17): every control whose accessible name is set by aria-label or aria-labelledby keeps the words a person\n// reads on it, in every language the app ships. WCAG 2.5.3 Label in Name: a voice-control user says what they see, so the\n// name has to contain the visible label.\n//\n// Two toggles did not: #crossPauseChk shows "Pause when another tab plays" and named itself "Pause this tab when another\n// tab or the installed app starts a video."; #backNavChk shows "Back button returns to the previous video (with a link\n// open)" and named itself "Back goes to the previous video you opened, instead of leaving the app.". Saying the visible\n// words matched neither control.\n//\n// Two instrument faults had to go first, and each reported controls that were fine:\n//   - an implicit <label> WRAPS its control, so the label\'s textContent contains the control\'s own text (a select\'s whole\n//     option list, a checkbox\'s own words): the label\'s text is read with the control taken out of it, otherwise 42\n//     controls read as mismatched;\n//   - a select\'s option list and an input\'s value are not the control\'s visible label, so a control with no <label> is\n//     out of scope rather than compared against its options: that kept 8 more.\n// The rule is the accessible-name order: aria-labelledby > aria-label > label/alt > text content > title. Only the first\n// two override visible text, so only they can break this rule; a title loses to the text content and is not a violation.\nconst assert = require(\'node:assert\');\nconst CHECK = () => {\n  const norm = (s) => (s || \'\').replace(/\\s+/g, \' \').trim().toLowerCase();\n  const strip = (s) => norm(s).replace(/[^\\p{L}\\p{N} ]+/gu, \' \').replace(/\\s+/g, \' \').trim();\n  const ownText = (el) => { const c = el.cloneNode(true); for (const n of c.querySelectorAll(\'[aria-hidden="true"],script,style\')) n.remove(); return norm(c.textContent); };\n  const visibleLabel = (el) => {\n    if (el.labels && el.labels.length) {\n      const parts = [];\n      for (const l of el.labels) {\n        if (!l.getClientRects().length) continue;\n        const c = l.cloneNode(true);\n        for (const inner of c.querySelectorAll(\'input,select,textarea,button,script,style,[aria-hidden="true"]\')) inner.remove();\n        if (norm(c.textContent)) parts.push(c.textContent);\n      }\n      if (norm(parts.join(\' \'))) return { vis: norm(parts.join(\' \')), from: \'label\' };\n    }\n    if (el.tagName === \'SELECT\' || el.tagName === \'INPUT\' || el.tagName === \'TEXTAREA\') return null;\n    const t = ownText(el);\n    if (t) return { vis: t, from: \'text\' };\n    return null;\n  };\n  const sel = \'button, a[href], input:not([type="hidden"]), select, textarea, summary, [tabindex]:not([tabindex="-1"]), [role="button"], [role="link"], [role="checkbox"], [role="tab"], [role="switch"]\';\n  const out = [], counted = { total: 0, overridden: 0 };\n  for (const el of document.querySelectorAll(sel)) {\n    if (!el.getClientRects().length) continue;\n    if (el.closest(\'[aria-hidden="true"]\') || el.closest(\'[inert]\')) continue;\n    counted.total++;\n    let nm = null;\n    const lb = el.getAttribute(\'aria-labelledby\');\n    if (lb) { const t = lb.split(/\\s+/).map((id) => document.getElementById(id)).filter(Boolean).map((n) => n.textContent).join(\' \'); if (norm(t)) nm = { name: norm(t), src: \'aria-labelledby\' }; }\n    if (!nm) { const al = el.getAttribute(\'aria-label\'); if (al && norm(al)) nm = { name: norm(al), src: \'aria-label\' }; }\n    if (!nm) continue;\n    counted.overridden++;\n    const vis = visibleLabel(el);\n    if (!vis) continue;\n    if (strip(nm.name).includes(strip(vis.vis))) continue;\n    out.push({ tag: el.tagName, id: el.id || \'\', cls: String(el.className).slice(0, 26), src: nm.src, name: nm.name.slice(0, 110), vis: vis.vis.slice(0, 110) });\n  }\n  return { out, counted, lang: document.documentElement.lang };\n};\nrequire(\'./round538-harness.cjs\')(async ({ p, boot, errors }) => {\n  await boot(); await p.waitForTimeout(2500); await p.setViewportSize({ width: 1000, height: 900 });\n  await p.evaluate(() => { for (const sec of document.querySelectorAll(\'section.sec-collapsed\')) { const t = sec.querySelector(\'.sec-toggle\'); if (t) t.click(); } for (const d of document.querySelectorAll(\'details:not([open])\')) { const s = d.querySelector(\':scope > summary\'); if (s) s.click(); } });\n  await p.waitForTimeout(1200);\n  const seen = {};\n  for (const lang of [\'en\', \'hi\']) {\n    if (lang !== \'en\') { await p.locator(\'#langBtn\').click(); await p.waitForFunction((l) => document.documentElement.lang === l, lang, { timeout: 30000 }); await p.waitForTimeout(800); }\n    /* Round 17518 (w13): the app folds names on its own 250 ms flush, and this guard measured 800 ms after the language\n       switch - close enough that a loaded box caught the page mid-pass and reported controls that were about to be fixed.\n       It waits for the count to stop moving instead: the same answer twice, 200 ms apart, or six seconds. */\n    let res = await p.evaluate(CHECK);\n    for (let i = 0; i < 30; i++) {\n      await p.waitForTimeout(200);\n      const next = await p.evaluate(CHECK);\n      if (next.out.length === res.out.length) { res = next; break; }\n      res = next;\n    }\n    assert.equal(res.lang, lang, \'the language the guard measures must be the one the app painted\');\n    seen[lang] = res;\n    console.log(\'  \' + lang + \': \' + res.counted.total + \' controls with a box and not hidden from the tree, \' + res.counted.overridden + \' named by aria-label/labelledby, \' + res.out.length + \' whose name does not contain the visible text\');\n    for (const r of res.out.slice(0, 10)) console.log(\'    FAIL \' + r.tag.toLowerCase() + (r.id ? \'#\' + r.id : r.cls ? \'.\' + r.cls : \'\') + \' [\' + r.src + \'] vis="\' + r.vis + \'" name="\' + r.name + \'"\');\n    assert.equal(res.out.length, 0, lang + \' has \' + res.out.length + \' control(s) whose accessible name does not contain the visible label\');\n    assert.ok(res.counted.total > 1000, lang + \' measured only \' + res.counted.total + \' controls - the population did not open\');\n    assert.ok(res.counted.overridden > 200, lang + \' found only \' + res.counted.overridden + \' overridden names - the rule is not reaching the page\');\n  }\n  // mutation self-check: a control whose name drops the visible words has to come out, or a green here is empty\n  /* Round 17518 (w13): this self-check was racing the app. The control it injects is folded by the Label-in-Name pass\n     (round 336 fix 4) on the next flush - measured: flagged immediately after the injection, and 900 ms later its name\n     read "Save changes - Store the draft", which is not a violation any more - so the check ran after the app had fixed\n     the thing it planted and reported "the guard did not see it" on a page where the guard was working. The control is\n     checked in the same turn it is added now, and the app folding it afterwards is asserted too, because that is the\n     behaviour the pass exists for. */\n  const mut = await p.evaluate((checkSrc) => {\n    const CHECK = eval(\'(\' + checkSrc + \')\');\n    const b = document.createElement(\'button\');\n    b.id = \'w17MutLabel\';\n    b.textContent = \'Save changes\';\n    b.setAttribute(\'aria-label\', \'Store the draft\');\n    document.body.appendChild(b);\n    const hit = CHECK().out.filter((r) => r.id === \'w17MutLabel\');\n    return { hit: hit.length, src: hit.length ? hit[0].src : null, label: b.getAttribute(\'aria-label\') };\n  }, CHECK.toString());\n  assert.equal(mut.hit, 1, \'a control whose name drops its visible words is flagged in the turn it is added (\' + JSON.stringify(mut) + \')\');\n  const folded = await p.waitForFunction(() => {\n    const b = document.getElementById(\'w17MutLabel\');\n    return !!b && /^save changes/i.test(b.getAttribute(\'aria-label\') || \'\');\n  }, null, { timeout: 5000 }).then(() => true).catch(() => false);\n  assert.equal(folded, true, \'and the app folds the visible words into that name on its next pass\');\n  const after = await p.evaluate(CHECK);\n  assert.equal(after.out.filter((r) => r.id === \'w17MutLabel\').length, 0, \'so it is not a violation once the app has folded it\');\n  console.log(\'  mutation self-check: an injected control showing "Save changes" named "Store the draft" -> flagged (\' + mut.src + \') in the turn it was added, and folded by the app afterwards\');\n  assert.deepEqual(errors, []);\n  console.log(\'PASS every aria-label/labelledby name contains the visible label in en and hi - \' + seen.en.counted.total + \' controls measured in each, \' + seen.en.counted.overridden + \'/\' + seen.hi.counted.overridden + \' overridden names, 0 mismatched; mutation flagged\');\n}).catch((e) => { console.error(e); process.exitCode = 1; });\n'


def run(c):
    return subprocess.run(c, cwd=cwd, check=True, capture_output=True, text=True).stdout.strip()


path = os.path.join(cwd, GUARD)
if not os.path.exists(path):
    print('round 17518: round14064 is not in the tree - re-read it')
    sys.exit(5)
if MARK in open(path, encoding='utf-8').read():
    print('round 17518: already applied')
    sys.exit(0)

subprocess.run(['git', 'fetch', '--quiet', 'origin', '+refs/heads/main:refs/remotes/origin/main'], cwd=cwd, check=True)
subprocess.run(['chmod', '-R', 'u+w', 'tests/fixtures'], cwd=cwd)
reset = subprocess.run(['git', 'reset', '--hard', '--quiet', 'origin/main'], cwd=cwd, capture_output=True, text=True)
if reset.returncode != 0:
    print('round 17518: the tree could not be reset to origin/main (exit ' + str(reset.returncode) + '): '
          + ((reset.stderr or '') + (reset.stdout or '')).strip()[-300:] + ' - refusing to run on a stale tip')
    sys.exit(5)
if run(['git', 'rev-parse', 'HEAD']) != run(['git', 'rev-parse', 'origin/main']):
    print('round 17518: HEAD is not origin/main after the reset - refusing to run on a stale tip')
    sys.exit(5)

# This guard is green only once round 17515 is in the tree: the bitrate chips' names are what it was catching. Refuse on a
# base without it rather than land a guard that is red for a reason another round owns.
import glob
chips = sorted(glob.glob(os.path.join(cwd, 'app-2.*.js')))
has_fix = False
for b in chips:
    if 'q + "k - "' in open(b, encoding='utf-8', errors='surrogateescape').read():
        has_fix = True
        break
if not has_fix:
    print('round 17518: the chip name fix (round 17515) is not in this base - land 17515 first')
    sys.exit(5)

with open(path, 'w', encoding='utf-8', newline='\n') as fh:
    fh.write(GUARD_TEXT)
run(['node', '--check', GUARD])

patch = 'scripts/patch-module-17518.py'
files = [GUARD, PREP]
base = run(['git', 'rev-parse', 'HEAD'])
subprocess.run([sys.executable, 'scripts/mkpatch.py', patch, base, '--declarations-only', 'package.json', *files], cwd=cwd, check=True)
manifest = open(os.path.join(cwd, patch), encoding='utf-8').read()


def carried(name, text):
    if ("io.open('" + name + "'") in text:
        return True
    if any(line.startswith(('BASEFILE', 'WHOLEFILE')) and ('"' + name + ' ') in line for line in text.splitlines()):
        return True
    return any(line.startswith('HUNK') and ('"' + name + ' ') in line for line in text.splitlines())


gone = [n for n in files if not carried(n, manifest)]
if gone:
    print('round 17518: the patch names but does not carry: ' + ', '.join(gone))
    sys.exit(5)
print('round 17518: applied - ' + GUARD + ', patch ' + patch)
