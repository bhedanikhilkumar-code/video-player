// Round 8263: importing a single-playlist file as a backup says which chip to use instead, and it said that chip was "in
// the queue card" - but Import playlist sits under the heading Saved playlists, and there is no queue card holding it.
// A person who followed the sentence looked in the wrong card for a chip one heading away. The test imports such a file
// and requires the sentence to name a heading that exists in the same card as the chip it points at.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await boot();
  if (await p.locator('#library').evaluate(e => e.classList.contains('sec-collapsed'))) await p.locator('#library .sec-toggle').click();
  const file = { app: 'hd-video-player', type: 'playlist', version: 1, exportedAt: new Date().toISOString(), name: 'Mix', items: [{ id: 'aaaaaaaaaaa', title: 'one' }] };
  await p.evaluate(() => { window.vpConfirm = function () { return Promise.resolve(false); }; });
  await p.locator('#libImportFile').setInputFiles({ name: 'pl.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(file)) });
  await p.waitForTimeout(1200);
  const out = await p.evaluate(() => {
    const msg = (document.getElementById('libBackupMsg') || {}).textContent || '';
    const chip = document.getElementById('plImportBtn');
    const card = chip && chip.closest('section');
    const heads = card ? [...card.querySelectorAll('h2,h3')].map((h) => h.textContent.trim()) : [];
    // the heading the chip sits under: the last one before it in document order
    let named = null;
    if (card) {
      const all = [...card.querySelectorAll('h2,h3')];
      all.forEach((h) => { if (h.compareDocumentPosition(chip) & Node.DOCUMENT_POSITION_FOLLOWING) named = h.textContent.trim(); });
    }
    return { msg, heads, chipHeading: named };
  });
  assert.match(out.msg, /one exported playlist, not a full backup/, 'the import names the file for what it is: ' + JSON.stringify(out.msg));
  assert.ok(out.chipHeading, 'Import playlist sits under a heading: ' + JSON.stringify(out));
  assert.ok(out.msg.indexOf(out.chipHeading) >= 0, 'the sentence names the heading the chip is actually under (' + out.chipHeading + '): ' + JSON.stringify(out.msg));
  assert.doesNotMatch(out.msg, /queue card/, 'and does not send anyone to a card that does not hold it: ' + JSON.stringify(out.msg));
  assert.deepEqual(errors, []);
  console.log('PASS the message names the card the Import playlist chip is actually in');
}).catch(e => { console.error(e); process.exitCode = 1; });
