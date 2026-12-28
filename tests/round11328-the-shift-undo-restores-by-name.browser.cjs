// Round 11328: the Shift moments undo restores by name, and its sentence matches what it could reach.
//
// Measured: two moments, "Moments +5s" moves them to 0:10 and 0:45; another tab then saves a third moment; pressing Undo
// leaves both times where they are and the toast still says "Moments back in place". The undo restored by position and gave
// up without a word when the list had grown.
//
// Second half, from the same round: when another tab has removed one of the moved moments, the undo restores the ones still
// there and says "These moments changed in another tab. Try again." - "Moments back in place" would be false about the set.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await p.evaluate(() => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [{ id: 'vid00000001', title: 'vid one' }], later: [], favs: [], hist: [], playlists: [] }));
    localStorage.setItem('vp-marks.v1', JSON.stringify({ vid00000001: [{ t: 5, name: 'intro' }, { t: 40, name: 'chorus' }] }));
  });
  await boot();
  await p.waitForTimeout(1400);
  await p.waitForSelector('#queueList .lib-open', { timeout: 20000 });
  await p.evaluate(() => { const o = document.querySelector('#queueList .lib-open'); if (o) o.click(); });
  await p.waitForTimeout(1600);
  const store = () => p.evaluate(() => localStorage.getItem('vp-marks.v1') || '');
  const toast = () => p.evaluate(() => (document.getElementById('vpToast') || {}).textContent || '');
  const otherTab = (marks) => p.evaluate((m) => {
    const v = JSON.stringify({ vid00000001: m });
    localStorage.setItem('vp-marks.v1', v);
    window.dispatchEvent(new StorageEvent('storage', { key: 'vp-marks.v1', newValue: v }));
  }, marks);

  // One: another tab adds a moment. Both moved moments come back, the added one is untouched, and the sentence is true.
  await p.evaluate(() => { const b = document.getElementById('markShiftFwdBtn'); if (b) b.click(); });
  await p.waitForTimeout(1200);
  assert.ok((await store()).indexOf('"t":10') >= 0, 'the shift moved the moments: ' + JSON.stringify(await store()));
  await otherTab([{ t: 10, name: 'intro' }, { t: 45, name: 'chorus' }, { t: 70, name: 'from the other tab' }]);
  await p.waitForTimeout(1300);
  await p.evaluate(() => { const u = document.querySelector('.vp-undo'); if (u) u.click(); });
  await p.waitForTimeout(1500);
  const after = await store();
  assert.ok(after.indexOf('"t":5') >= 0 && after.indexOf('"t":40') >= 0, 'the undo put the shifted moments back: ' + JSON.stringify(after));
  assert.ok(after.indexOf('from the other tab') >= 0, 'and left the other tab\'s moment alone: ' + JSON.stringify(after));
  assert.ok(/back in place/.test(await toast()), 'the toast claims what happened: ' + JSON.stringify(await toast()));

  // Two: another tab removes one of the moved moments. The undo restores what it can and says the set changed.
  await p.evaluate(() => { const b = document.getElementById('markShiftFwdBtn'); if (b) b.click(); });
  await p.waitForTimeout(1200);
  await otherTab([{ t: 10, name: 'intro' }]);
  await p.waitForTimeout(1300);
  await p.evaluate(() => { const u = document.querySelector('.vp-undo'); if (u) u.click(); });
  await p.waitForTimeout(1500);
  const after2 = await store();
  assert.ok(after2.indexOf('"t":5') >= 0, 'the moment that is still there is put back: ' + JSON.stringify(after2));
  assert.ok(after2.indexOf('chorus') < 0, 'and the moment another tab removed is not resurrected: ' + JSON.stringify(after2));
  assert.ok(/changed in another tab/.test(await toast()), 'the toast says the set changed rather than that all are back: ' + JSON.stringify(await toast()));
  assert.deepEqual(errors, []);
  console.log('PASS the shift undo restores by name and its sentence matches');
}).catch(e => { console.error(e); process.exitCode = 1; });
