// Round 8251: bkMark records that a backup was made so the reminder card stops asking. It wrote inside a bare catch,
// so on a device whose storage is full the file downloaded and the card said "Backup saved" while the app forgot it:
// the reminder kept nagging and nothing said why. The test makes storage refuse that one key and requires both
// halves: the mark did not land, and the person was told. Then, with storage working, the mark lands silently.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await boot();
  if (await p.locator('#library').evaluate(e => e.classList.contains('sec-collapsed'))) await p.locator('#library .sec-toggle').click();
  await p.evaluate(() => {
    window.__setItem8251 = Storage.prototype.setItem;
    Storage.prototype.setItem = function (k, v) {
      if (k === 'vp-backup-last.v1') throw new DOMException('QuotaExceededError');
      return window.__setItem8251.call(this, k, v);
    };
  });
  const [dl] = await Promise.all([p.waitForEvent('download'), p.locator('#libExport').click()]);
  assert.ok(dl, 'the backup file itself still downloads');
  await p.waitForTimeout(2000);
  const refused = await p.evaluate(() => ({ toast: (document.getElementById('vpToast') || {}).textContent || '', mark: localStorage.getItem('vp-backup-last.v1') }));
  assert.equal(refused.mark, null, 'the refused mark stored nothing: ' + JSON.stringify(refused.mark));
  assert.match(refused.toast, /Could not save/, 'the refused mark is reported: ' + JSON.stringify(refused.toast));

  // with storage working the same export marks the backup, silently
  await p.evaluate(() => { Storage.prototype.setItem = window.__setItem8251; var t = document.getElementById('vpToast'); if (t) t.textContent = ''; });
  const [dl2] = await Promise.all([p.waitForEvent('download'), p.locator('#libExport').click()]);
  assert.ok(dl2, 'the second export downloads too');
  await p.waitForTimeout(600);
  const marked = await p.evaluate(() => ({ mark: Number(localStorage.getItem('vp-backup-last.v1') || 0), toast: (document.getElementById('vpToast') || {}).textContent || '' }));
  assert.ok(marked.mark > 0, 'the mark lands once storage works: ' + JSON.stringify(marked.mark));
  assert.doesNotMatch(marked.toast, /Could not save/, 'and nothing is reported for a write that worked: ' + JSON.stringify(marked.toast));
  assert.deepEqual(errors, []);
  console.log('PASS a backup the device cannot record says so, and the mark lands once storage works');
}).catch(e => { console.error(e); process.exitCode = 1; });
