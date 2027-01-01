#!/usr/bin/env python3
"""Round 17515 (w13): the MP3 bitrate chips name the words they show, in both languages.

The three chips show "128k", "192k" and "320k" and named themselves "MP3 quality {q} kbps". WCAG 2.5.3 (Label in Name)
wants the visible words inside the accessible name, and "128k" is not inside "MP3 quality 128 kbps" - a voice-control user
says what they see.

English gets away with it today by accident: the Label-in-Name pass (round 336 fix 4) folds the visible words into the
name, and with the chip's text as one run it reads "128k" and folds. In Hindi the language pass wraps the Latin run, so the
chip is 128 + <span lang="en">k</span>; the fold joins child nodes with a space (round 353's fix for run-together words),
reads "128 k", finds that inside "128 kbps" and leaves the name alone. That is the red this round closes, and it is why the
guard fails in hi on the tree this lands on.

The fix is at the chip, not in the fold: the visible token goes first in the name, in the form the chip shows it -
"128k - MP3 quality 128 kbps". Changing the fold to stop inserting spaces would undo round 353.

Proof, red first: tests/round17515-the-bitrate-chips-name-the-words-they-show.browser.cjs fails on this tree
("hi: the chip showing "128k" names it ({text:128k, label:MP3 क्वालिटी 128 kbps})") and passes with the change in both
languages, and it also holds that each name still says what the number means.

Run as: python3 scripts/prep-17515.py [tree]
"""
import glob
import hashlib
import os
import subprocess
import sys

cwd = os.path.abspath(sys.argv[1] if len(sys.argv) > 1 else os.getcwd())
GUARD = 'tests/round17515-the-bitrate-chips-name-the-words-they-show.browser.cjs'
PREP = 'scripts/prep-17515.py'
MARK = 'Round 17515 (w13)'
OLD = '      b.setAttribute("aria-label", T("MP3 quality") + " " + q + " kbps");'
NEW = '      /* Round 17515 (w13): the chip shows "128k" and named itself "MP3 quality 128 kbps", so the word a person\n         says - 128k - was not in its name (WCAG 2.5.3 Label in Name). The Label-in-Name pass repairs this in English\n         and cannot in Hindi: there the language pass wraps the Latin run, so the chip reads 128 + <span lang="en">k</span>,\n         and the fold joins child nodes with a space (round 353\'s fix for run-together words), reads "128 k", finds that\n         inside "128 kbps" and leaves the name alone. The visible token goes first here, in the form the chip shows it. */\n      b.setAttribute("aria-label", q + "k - " + T("MP3 quality") + " " + q + " kbps");'
GUARD_TEXT = '// Round 17515 (w13): the MP3 bitrate chips show "128k", "192k" and "320k" and named themselves "MP3 quality 128 kbps",\n// so the word a person reads - and would say to a voice control - was not in the accessible name (WCAG 2.5.3, Label in\n// Name). The Label-in-Name pass cannot repair this one: the chip\'s text is 128 + <span>k</span>, and the pass joins child\n// nodes with a space (round 353\'s fix for run-together words), so it reads "128 k", finds that inside "128 kbps" and\n// leaves the name alone. The visible token is put first in the name now, in the form the chip shows it.\n// This guard holds two things in both languages: the name carries the visible token, and it still explains the choice.\nconst assert = require(\'node:assert/strict\');\nrequire(\'./round538-harness.cjs\')(async ({ p, boot }) => {\n  const chips = () => p.evaluate(() => [].slice.call(document.querySelectorAll(\'button.chip\'))\n    .filter((b) => /^\\d+k$/.test((b.textContent || \'\').trim()))\n    .map((b) => ({ text: (b.textContent || \'\').trim(), label: b.getAttribute(\'aria-label\') || \'\' })));\n\n  await boot();\n  await p.waitForTimeout(2000);\n  const check = async (lang) => {\n    // Press a chip first: that runs the app\'s own painter over all three, which is the write that sets the name. Without\n    // it the chips can still be carrying an earlier render\'s label and the guard would be measuring the wrong write.\n    await p.evaluate(() => {\n      const b = [].slice.call(document.querySelectorAll(\'button.chip\')).filter((x) => /^\\d+k$/.test((x.textContent || \'\').trim()))[1];\n      if (b) b.click();\n    });\n    await p.waitForTimeout(500);\n    const list = await chips();\n    assert.equal(list.length, 3, lang + \': the three bitrate chips are on the page (\' + JSON.stringify(list) + \')\');\n    for (const c of list) {\n      assert.ok(c.label.indexOf(c.text) >= 0, lang + \': the chip showing "\' + c.text + \'" names it (\' + JSON.stringify(c) + \')\');\n      assert.ok(/kbps/.test(c.label), lang + \': and still says what the number means (\' + JSON.stringify(c) + \')\');\n    }\n    return list;\n  };\n  const en = await check(\'en\');\n  await p.locator(\'#langBtn\').click();\n  await p.waitForFunction(() => document.documentElement.lang === \'hi\', null, { timeout: 30000 });\n  await p.waitForTimeout(1200);\n  const hi = await check(\'hi\');\n  console.log(\'PASS the bitrate chips name the words they show, in en (\' + en[0].label + \') and hi (\' + hi[0].label + \')\');\n});\n'


def run(c):
    return subprocess.run(c, cwd=cwd, check=True, capture_output=True, text=True).stdout.strip()


html_path = os.path.join(cwd, 'index.html')
# Already applied in this worktree: the marker lives in the second bundle, not in index.html, so the check reads the
# bundles the tree holds.
for _b in glob.glob(os.path.join(cwd, 'app-2.*.js')):
    if MARK in open(_b, encoding='utf-8', errors='surrogateescape').read():
        print('round 17515: already applied')
        sys.exit(0)

# The base has to move before anything is written, and a reset that cannot run leaves the tree on the OLD tip - the guard
# then runs against stale code while everything looks green (w9's silent-stale-tip hazard). tests/fixtures carries files
# that are chmod a-w, which makes `git reset --hard` exit 128, so the tree is made writable first, the reset's status is
# fatal, and the tip is read back rather than assumed.
subprocess.run(['git', 'fetch', '--quiet', 'origin', '+refs/heads/main:refs/remotes/origin/main'], cwd=cwd, check=True)
subprocess.run(['chmod', '-R', 'u+w', 'tests/fixtures'], cwd=cwd)
reset = subprocess.run(['git', 'reset', '--hard', '--quiet', 'origin/main'], cwd=cwd, capture_output=True, text=True)
if reset.returncode != 0:
    print('round 17515: the tree could not be reset to origin/main (exit %d): %s - refusing to run on a stale tip'
          % (reset.returncode, ((reset.stderr or '') + (reset.stdout or '')).strip()[-300:]))
    sys.exit(5)
if run(['git', 'rev-parse', 'HEAD']) != run(['git', 'rev-parse', 'origin/main']):
    print('round 17515: HEAD is not origin/main after the reset - refusing to run on a stale tip')
    sys.exit(5)
subprocess.run(['git', 'clean', '-fdq', 'app-*.js'], cwd=cwd, check=True)
subprocess.run(['sh', 'scripts/keep-base-bundle.sh', 'origin/main'], cwd=cwd, check=True)

html = open(html_path, encoding='utf-8', errors='surrogateescape').read()
if MARK in html:
    print('round 17515: this round is already on main')
    sys.exit(3)

# The chip painter lives in the second bundle: app-2.<hash>.js, named in index.html and in scripts/bundles.manifest.
bundles = sorted(glob.glob(os.path.join(cwd, 'app-2.*.js')))
if len(bundles) != 1:
    print('round 17515: expected one app-2 bundle, found %d - re-read the tree' % len(bundles))
    sys.exit(5)
old_bundle = os.path.basename(bundles[0])
btext = open(bundles[0], encoding='utf-8', errors='surrogateescape').read()
if btext.count(OLD) != 1:
    print('round 17515: the bitrate chip name appears %d times, expected 1 - re-read it' % btext.count(OLD))
    sys.exit(5)
btext = btext.replace(OLD, NEW)
data = btext.encode('utf-8', 'surrogateescape')
new_bundle = 'app-2.' + hashlib.sha1(data).hexdigest()[:10] + '.js'
with open(os.path.join(cwd, new_bundle), 'wb') as fh:
    fh.write(data)
os.remove(bundles[0])
html = html.replace(old_bundle, new_bundle)
open(html_path, 'w', encoding='utf-8', errors='surrogateescape', newline='\n').write(html)
man_path = os.path.join(cwd, 'scripts/bundles.manifest')
man = open(man_path, encoding='utf-8').read()
man = man.replace(old_bundle, new_bundle).replace(old_bundle.split('.')[1], new_bundle.split('.')[1])
open(man_path, 'w', encoding='utf-8', newline='\n').write(man)

with open(os.path.join(cwd, GUARD), 'w', encoding='utf-8', newline='\n') as fh:
    fh.write(GUARD_TEXT)
run(['node', '--check', GUARD])

patch = 'scripts/patch-module-17515.py'
files = ['index.html', new_bundle, GUARD, 'scripts/bundles.manifest', PREP]
base = run(['git', 'rev-parse', 'HEAD'])
subprocess.run([sys.executable, 'scripts/mkpatch.py', patch, base, *files], cwd=cwd, check=True)
manifest = open(os.path.join(cwd, patch), encoding='utf-8').read()


def carried(name, text):
    if ("io.open('%s'" % name) in text:
        return True
    if any(line.startswith(('BASEFILE', 'WHOLEFILE')) and ('"%s ' % name) in line for line in text.splitlines()):
        return True
    return any(line.startswith('HUNK') and ('"%s ' % name) in line for line in text.splitlines())


missing = [n for n in files if not carried(n, manifest)]
if missing:
    print('round 17515: the patch names but does not carry: ' + ', '.join(missing))
    sys.exit(5)
print('round 17515: applied, ' + old_bundle + ' -> ' + new_bundle)
