// Round 8854: the export wrote vp-chapters.v1 exactly as it sat on the device, and the "Chapters included: N." line
// counted its raw keys - so a key no reader can address rode the file and was counted, and the export, the Check backup
// card and the restore line disagreed about the same file. Round 8853 gave the store one key rule; this asks that rule
// on the export side too. The property this test holds: a backup carries only chapter sets a reader could open, and the
// line that counts them counts the same ones.
const assert = require('node:assert/strict'), fs = require('node:fs');
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  const YT = 'aaaaaaaaaaa', LOCAL = 'clip.mp4|1234|1700000000';
  const store = {};
  store[YT] = [{ t: 10, title: 'one' }];
  store[LOCAL] = [{ t: 20, title: 'local file' }];
  store['short'] = [{ t: 30, title: 'impossible key' }];
  store[''] = [{ t: 40, title: 'no key at all' }];

  await boot();
  await p.evaluate((s) => { localStorage.setItem('vp-chapters.v1', JSON.stringify(s)); }, store);
  await boot();
  if (await p.locator('#library').evaluate(e => e.classList.contains('sec-collapsed'))) await p.locator('#library .sec-toggle').click();
  const [dl] = await Promise.all([p.waitForEvent('download'), p.locator('#libExport').click()]);
  await p.waitForTimeout(400);
  const file = JSON.parse(fs.readFileSync(await dl.path(), 'utf8'));
  const keys = Object.keys((file.settings && file.settings['vp-chapters.v1']) || {});
  const msg = await p.evaluate(() => (document.getElementById('libBackupMsg') || {}).textContent || '');

  assert.deepEqual(keys.sort(), [YT, LOCAL].sort(), 'the file carries only the sets a reader could open: ' + JSON.stringify(keys));
  assert.match(msg, /Chapters included: 2\./, 'and the line counts those two: ' + JSON.stringify(msg));
  assert.deepEqual(errors, []);
  console.log('PASS a backup carries only chapter sets a reader could open, and the line counts the same ones');
}).catch(e => { console.error(e); process.exitCode = 1; });
