// Round 14849 (w5): a backup saved on a full device said it had not saved.
const assert = require('node:assert/strict');
require('./round445-harness.cjs')(async ({ p, errors }) => {
  const boot = async (lang) => {
    await p.evaluate((l) => {
      localStorage.clear(); localStorage.setItem('vp-tour.v1', '1'); localStorage.setItem('vp-tips.v1', '1');
      localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: l, lowFxHinted: true, dsHinted: true, battHinted: true, langPick360: true }));
      localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], favs: [{ id: 'ccccccccccc', title: 'C' }], later: [], hist: [], pls: [] }));
    }, lang);
    await p.reload({ waitUntil: 'domcontentloaded' });
    await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 60000 });
    await p.waitForTimeout(1500);
  };
  const msg = () => p.evaluate(() => (document.getElementById('libBackupMsg') || {}).textContent.trim());
  const toast = () => p.evaluate(() => { const t = document.querySelector('.vp-toast-text3391'); return t ? t.textContent.trim() : ''; });
  await boot('en');
  const [dl] = await Promise.all([p.waitForEvent('download', { timeout: 20000 }).catch(() => null), p.click('#libExport').catch(() => null)]);
  assert.ok(dl, 'the backup file downloads');
  assert.ok(/Backup saved/i.test(await msg()), 'and the line says it saved (' + JSON.stringify(await msg()) + ')');
  assert.ok(!/could not be saved/i.test(await msg()), 'with nothing about a reminder when the device has room');
  await boot('en');
  await p.evaluate(() => { const of = Storage.prototype.setItem; Storage.prototype.setItem = function (k) { if (String(k).indexOf('vp-') === 0) throw new Error('quota'); return of.apply(this, arguments); }; });
  const [dl2] = await Promise.all([p.waitForEvent('download', { timeout: 20000 }).catch(() => null), p.click('#libExport').catch(() => null)]);
  await p.waitForTimeout(1200);
  const m2 = await msg();
  assert.ok(dl2, 'the backup still downloads on a full device');
  assert.ok(/Backup saved/i.test(m2), 'and the line still says the backup saved (' + JSON.stringify(m2) + ')');
  assert.ok(/reminder that one was taken could not be saved/i.test(m2), 'and names the one thing that did not save (' + JSON.stringify(m2) + ')');
  assert.ok(!/could not save - the browser/i.test(await toast()), 'the toast no longer says the save failed (' + JSON.stringify(await toast()) + ')');
  assert.deepEqual(errors, []);
  console.log('PASS a backup saved on a full device says the backup saved and names the reminder that did not');
});
