// Run: node tests/round7658-storage-meter-counts-characters.browser.cjs
// Round 7658: the Storage check charged every character twice when it added up what the app keeps, but the
// browser's 5 MB is 5 MB of characters (measured at 5,238,886 on this build). A store half full therefore read
// 100% and the card told the person to trim notes, history or downloads while there was plenty of room left.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  const room = await p.evaluate(() => {
    localStorage.setItem('vp-quota7658', 'x'.repeat(2600000));
    // the store still takes another write, so there really is room
    let ok = true;
    try { localStorage.setItem('vp-probe7658', 'y'.repeat(200000)); } catch (e) { ok = false; }
    return ok;
  });
  assert.ok(room, 'the test needs a store with room left after the seed');
  await boot();
  await p.evaluate(() => { const b = document.getElementById('storChkBtn'); if (b) b.click(); });
  await p.waitForTimeout(400);
  const card = await p.evaluate(() => (document.getElementById('storChkPanel') || {}).textContent || '');
  assert.ok(/Plenty of room/.test(card), 'a store with room left reads as having room; the card showed ' + JSON.stringify(card.slice(0, 200)));
  assert.ok(!/Getting full/.test(card), 'the card does not tell the person to trim notes and history while there is room; it showed ' + JSON.stringify(card.slice(0, 200)));
  const pct = Number((card.match(/\((\d+)%\)/) || [])[1]);
  assert.ok(pct > 30 && pct < 70, 'the meter reads about half full for a store with half its room left, not ' + pct + '%: ' + JSON.stringify(card.slice(0, 200)));
  assert.deepEqual(errors, []);
  console.log('PASS the storage meter counts characters, so half full does not read as full');
}).catch(e => { console.error(e); process.exitCode = 1; });
