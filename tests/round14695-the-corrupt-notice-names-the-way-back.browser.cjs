// Round 14695 (w16): the corrupt-store notice ended "Import a backup to bring it back.", and no backup carries a
// recovered copy - the backup screen says so itself. Round 14684 gave the copy a real way back on the storage card.
// The guard holds the durable fact: the notice names that way back, and it no longer sends the person to a backup.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  await p.setViewportSize({ width: 390, height: 844 });
  await p.evaluate(() => { localStorage.clear(); localStorage.setItem('vp-tags.v1', '"just a string"'); });
  await p.reload({ waitUntil: 'domcontentloaded' });
  await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 20000 });
  await p.waitForTimeout(2500);
  const notice = await p.evaluate(() => (document.getElementById('vpToast') || {}).textContent ? document.getElementById('vpToast').textContent.replace(/\s+/g, ' ').trim() : '');
  assert.ok(/manage app storage|put it back/i.test(notice), 'the notice names the storage card way back, got ' + JSON.stringify(notice.slice(0, 160)));
  assert.ok(!/import a backup/i.test(notice), 'and no longer sends the person to a backup, got ' + JSON.stringify(notice.slice(0, 160)));
  console.log('PASS the corrupt-store notice names the way back that exists');
});
