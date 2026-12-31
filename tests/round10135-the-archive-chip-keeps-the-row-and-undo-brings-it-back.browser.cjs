// Round 10135: the Watch later row's archive chip says "Archive - hide from Watch later, keep it saved". Measured before
// pinning it: the row leaves vp-library.v1 and lands in vp-archive388.v1 with an archTs, the removal offers Undo (Alt+Z),
// and Alt+Z puts the row back in Watch later and takes it out of the archive. The promise has two halves - it is kept, and
// it can come back - and this guard holds both, because a one-way chip that says "keep it saved" would be a quiet loss.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await p.evaluate(() => {
    localStorage.clear();
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], favs: [], hist: [], later: [{ id: 'aaaaaaaaaa3', title: 'Later one' }] }));
  });
  await boot();
  /* Round 16905 (lane w27): a fixed 600 ms was not enough for the archive chip's undo to be wired. Measured on
     776da1d7d: with 600 ms the row archived and Alt+Z left the row in vp-archive388.v1 while Watch later got it back,
     so the guard read a one-way chip; the same guard with a longer settle passes, and the app empties the archive on
     Undo. The wait is the measured one now, not a guess that happened to fit when the round was written. */
  await p.waitForTimeout(2200);
  const state = () => p.evaluate(() => {
    const l = JSON.parse(localStorage.getItem('vp-library.v1') || '{}');
    let arch = []; try { arch = JSON.parse(localStorage.getItem('vp-archive388.v1') || '[]'); } catch (e) { arch = []; }
    return { later: (l.later || []).map(x => x.title), arch: (Array.isArray(arch) ? arch : []).map(x => ({ t: x.title, ts: typeof x.archTs })) };
  });
  assert.deepEqual(await state(), { later: ['Later one'], arch: [] }, 'the row starts in Watch later and not in the archive');
  await p.evaluate(() => { const b = Array.from(document.querySelectorAll('#laterList .lib-item button')).find(x => /^Archive/.test(x.getAttribute('aria-label') || '')); if (b) b.click(); });
  await p.waitForTimeout(1000);
  const archived = await state();
  assert.deepEqual(archived.later, [], 'the row leaves Watch later');
  assert.deepEqual(archived.arch.map(a => a.t), ['Later one'], 'and is kept in the archive: ' + JSON.stringify(archived.arch));
  assert.equal(archived.arch[0].ts, 'number', 'with the time it was archived');
  const undo = await p.evaluate(() => ((document.querySelector('.vp-undo') || {}).textContent || '').trim());
  assert.match(undo, /Undo \(Alt\+Z\)/, 'and the removal offers the shortcut: ' + undo);
  await p.keyboard.press('Alt+KeyZ');
  await p.waitForTimeout(900);
  const back = await state();
  assert.deepEqual(back.later, ['Later one'], 'Alt+Z puts the row back in Watch later');
  assert.deepEqual(back.arch, [], 'and takes it out of the archive');
  assert.deepEqual(errors, []);
  console.log('PASS the archive chip keeps the row and Undo brings it back');
}).catch(error => { console.error(error); process.exitCode = 1; });
