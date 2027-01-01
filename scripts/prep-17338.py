#!/usr/bin/env python3
"""Product round: an undo whose write was refused says so instead of saying nothing.

The recent-downloads card offers Undo after Clear. When the device refuses the undo's write, the app said nothing at all: the store stayed
empty, no sentence came, and the note kept reading "Recent downloads cleared - press Alt+Z to undo." over a list the undo could not bring
back (measured on main at 100, 300, 600, 1200 and 2000 ms after the click, the note never changed). app-1 suppressed the false "restored"
line and had no else. A refusal now raises the app's one storage warning.

The guard is part of the round: it answers the clear's confirm dialog (round 189's glass dialog), records every note as it paints, and
asserts both halves - the note never claims a restore, and it does say the save was refused.

THE ROUND NUMBER COMES FROM THIS FILE'S NAME: prep-<N>.py -> N. Rename the file to the number the lander gives you and run it; nothing else
carries the number by hand. Run as: python3 scripts/prep-<N>.py /tmp/vbr4
"""
import glob
import hashlib
import io
import os
import re
import shutil
import subprocess
import sys

cwd = os.path.abspath(sys.argv[1] if len(sys.argv) > 1 else os.getcwd())
_m = re.match(r'prep-(\d+)\.py$', os.path.basename(__file__))
if not _m:
    sys.exit('prep: name this file prep-<round>.py - the round number comes from the file name')
ROUND = _m.group(1)
MARK = 'Round ' + ROUND
PREP = 'scripts/prep-' + ROUND + '.py'
PATCH = 'patch-module-' + ROUND + '.py'
GUARD = 'tests/round9305-an-undo-that-could-not-be-written-does-not-claim-a-restore.browser.cjs'

APP_OLD = '      if (doneMsg && said13057 !== false && !libWriteRefused8851 && !threw11213) toast(doneMsg);'
APP_NEW_RAW = '      if (doneMsg && said13057 !== false && !libWriteRefused8851 && !threw11213) toast(doneMsg);\n      /* Round @@ROUND@@ (w13): a refused undo was silent - measured on main: Clear recent downloads, the device refuses the write, press Undo,\n         and nothing happened at all - the store stayed empty, no sentence came, and the note still read "Recent downloads cleared - press\n         Alt+Z to undo." over a list the undo could not bring back. A refusal now says what every other refused write says, the app\'s one\n         storage warning, so the person knows the undo did not land. It still never says the restore happened. */\n      else if (libWriteRefused8851 || threw11213) { try { if (typeof window.vpStorageWarning276 === "function") window.vpStorageWarning276(); } catch (eW@@ROUND@@) {} }'

GUARD_RAW = r'''// Round 9305: an undo that could not be written does not say it restored the list.
//
// The recent-downloads card offers Undo after Clear. That undo wrote the snapshot back and the note said "Recent
// downloads restored" whatever the write did, so a refused restore was announced as a restore - the list showed
// it and the next open showed it undone. Round 8851 fixed exactly this for the library's own undos by making the
// note read the write's result; this card lives outside that closure, so its undo could not ask. It can now.
const assert = require('node:assert/strict');
const API = 'https://vp-downloader.onrender.com';
require('./round538-harness.cjs')(async ({ p, boot }) => {
  await p.route(API + '/**', route => route.fulfill({ status: 200, contentType: 'application/json', body: '{}' }));
  // Round @@ROUND@@ (w13): the note is recorded as it paints, from the first frame, so a sentence that comes and goes inside the wait is
  // still read - a fixed read could miss a lie that expired, and then the anti-lie assert below could never fail.
  await p.addInitScript(() => {
    window.__vpNoteLog = [];
    const tick = () => {
      const t = document.getElementById('vpToast');
      const s = t ? (t.textContent || '').replace(/\s+/g, ' ').trim() : '';
      if (s && window.__vpNoteLog[window.__vpNoteLog.length - 1] !== s) window.__vpNoteLog.push(s);
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  });
  await boot();
  if (await p.locator('#dl').evaluate(el => el.classList.contains('sec-collapsed'))) await p.locator('#dl .sec-toggle').click();

  // Two recent downloads on the card, put there the way the app stores them.
  await p.evaluate(() => localStorage.setItem('vp-dl-hist', JSON.stringify([
    { url: 'https://fixture.example/one.mp4', title: 'One', kind: 'video', t: Date.now() },
    { url: 'https://fixture.example/two.mp4', title: 'Two', kind: 'video', t: Date.now() - 1000 }
  ])));
  await p.evaluate(() => window.__dlHistRender());
  assert.equal(await p.evaluate(() => document.querySelectorAll('#dlHist li').length), 2, 'the card shows the two rows');

  /* Round @@ROUND@@ (w13): the clear grew a confirm step (round 189's glass dialog, `await window.vpConfirm("Clear the download history?
     {n} entries will be removed.", "Clear")`). This guard clicked and read the rows at once, so it read a page where the dialog was still
     open and nothing had been attempted - red for the wrong reason. The dialog is answered the way a person answers it. */
  const answerClear = async () => {
    for (let i = 0; i < 40; i++) {
      const done = await p.evaluate(() => {
        const box = document.getElementById('vpAskMessage');
        if (!box || box.offsetParent === null || !(box.textContent || '').trim()) return false;
        let scope = box.parentElement; while (scope && scope.querySelectorAll('button').length === 0) scope = scope.parentElement;
        const b = [...(scope || document).querySelectorAll('button')].find((x) => /^Clear$/i.test((x.textContent || '').trim()));
        if (!b) return false; b.click(); return true;
      });
      if (done) return true;
      await p.waitForTimeout(250);
    }
    return false;
  };
  await p.locator('#dlHistClear').click();
  await answerClear();
  assert.equal(await p.evaluate(() => document.querySelectorAll('#dlHist li').length), 0, 'Clear takes them');
  await p.waitForFunction(() => !!document.querySelector('#vpToast .vp-undo'), null, { timeout: 8000 });

  // From here the device refuses this store, so the restore cannot land.
  await p.evaluate(() => {
    const real = Storage.prototype.setItem;
    Storage.prototype.setItem = function (k, v) { if (k === 'vp-dl-hist') throw new DOMException('QuotaExceededError', 'QuotaExceededError'); return real.call(this, k, v); };
  });
  await p.locator('#vpToast .vp-undo').click();
  // Round @@ROUND@@ (w13): the warning is raised after the app's own short delay (storageWarn waits 900 ms so a burst of refusals says so
  // once), so the note is waited for instead of read at a fixed 600 ms - which read the old "cleared" line and called it a lie.
  await p.waitForFunction(() => (window.__vpNoteLog || []).some((t) => /Could not save|restored/i.test(t)), null, { timeout: 8000 }).catch(() => {});
  const said = await p.evaluate(() => (window.__vpNoteLog || []).join(' | '));
  assert.doesNotMatch(said, /Recent downloads restored/, 'the note does not claim a restore that did not happen (' + said + ')');
  assert.match(said, /Could not save/, 'it says the save was refused instead (' + said + ')');
  assert.equal(await p.evaluate(() => document.querySelectorAll('#dlHist li').length), 0, 'and the card shows what is really there');
  console.log('PASS an undo whose write was refused says the save failed instead of claiming the list came back');
}).catch(error => { console.error(error); process.exitCode = 1; });
'''

APP_NEW = APP_NEW_RAW.replace('@@ROUND@@', ROUND)
GUARD_SRC = GUARD_RAW.replace('@@ROUND@@', ROUND)


def run(c):
    return subprocess.run(c, cwd=cwd, check=True, capture_output=True, text=True).stdout.strip()


def bundle():
    names = sorted(glob.glob(os.path.join(cwd, 'app-1.*.js')))
    if not names:
        sys.exit('prep: no app-1 bundle in this tree')
    return names[0]


def base_has_marker():
    out = subprocess.run(['git', 'show', 'HEAD:' + os.path.basename(bundle())], cwd=cwd, capture_output=True, text=True)
    return out.returncode == 0 and MARK in out.stdout


subprocess.run(['git', 'fetch', '--quiet', 'origin', '+refs/heads/main:refs/remotes/origin/main'], cwd=cwd, check=True)
subprocess.run(['git', 'reset', '--hard', '--quiet', 'origin/main'], cwd=cwd, check=True)

# The base already carries this round: the lander must stop, not commit an empty shell.
if base_has_marker():
    print('this round is already on main, stopping')
    sys.exit(3)

subprocess.run(['sh', 'scripts/keep-base-bundle.sh', 'origin/main'], cwd=cwd, check=True)
html = io.open(os.path.join(cwd, 'index.html'), encoding='utf-8').read()
for f in glob.glob(os.path.join(cwd, 'app-*.js')):
    if '"%s"' % os.path.basename(f) not in html:
        os.remove(f)

old_bundle = os.path.basename(bundle())
data = io.open(os.path.join(cwd, old_bundle), encoding='utf-8').read()

# Re-apply path: this tree already carries the round (the prep ran once inside the lock).
if MARK in data and MARK in io.open(os.path.join(cwd, GUARD), encoding='utf-8').read():
    print('already')
    print('base ' + run(['git', 'rev-parse', 'HEAD']))
    sys.exit(0)

if data.count(APP_OLD) != 1:
    sys.exit('prep: the undo anchor appears %d times in %s' % (data.count(APP_OLD), old_bundle))
data = data.replace(APP_OLD, APP_NEW, 1)
io.open(os.path.join(cwd, old_bundle), 'w', encoding='utf-8', newline='\n').write(data)
io.open(os.path.join(cwd, GUARD), 'w', encoding='utf-8', newline='\n').write(GUARD_SRC)
subprocess.run(['node', '--check', GUARD], cwd=cwd, check=True)

new_bundle = 'app-1.' + hashlib.sha1(data.encode('utf-8')).hexdigest()[:10] + '.js'
os.rename(os.path.join(cwd, old_bundle), os.path.join(cwd, new_bundle))
html = html.replace(old_bundle, new_bundle)
io.open(os.path.join(cwd, 'index.html'), 'w', encoding='utf-8', newline='\n').write(html)
man_path = os.path.join(cwd, 'scripts/bundles.manifest')
man = io.open(man_path, encoding='utf-8').read()
man = man.replace(old_bundle, new_bundle).replace(old_bundle.split('.')[1], new_bundle.split('.')[1])
io.open(man_path, 'w', encoding='utf-8', newline='\n').write(man)

# This prep declares itself, so a re-apply finds the file it ran from.
_dest = os.path.join(cwd, PREP)
if os.path.abspath(__file__) != os.path.abspath(_dest):
    shutil.copyfile(__file__, _dest)

base = run(['git', 'rev-parse', 'HEAD'])
files = [new_bundle, 'index.html', 'scripts/bundles.manifest', GUARD, PREP]
subprocess.run(['python3', 'scripts/mkpatch.py', '--declarations-only', 'package.json', PATCH, base] + files + [old_bundle],
               cwd=cwd, check=True)

back = io.open(os.path.join(cwd, new_bundle), encoding='utf-8').read()
if MARK not in back or ('catch (eW' + ROUND + ')') not in back:
    sys.exit('carry check failed: the app patch is not in the bundle')
if MARK not in io.open(os.path.join(cwd, GUARD), encoding='utf-8').read():
    sys.exit('carry check failed: the guard is not the round guard')
print('base ' + base)
print('files ' + ' '.join(files))
print('delete ' + old_bundle)
print('patch ' + PATCH)
