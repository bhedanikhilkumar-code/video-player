// Round 9770 (w2): the deck exchange owned a status line and answered both export outcomes in toasts, while the same line
// already carried its import answers. "No cards to export." is a refusal in the card that holds the button; "TSV file
// saved" is what the button did.
//
// The line is also a standing description of the file on screen, so the message is kept as a key and translated at paint,
// and paint prefers it. The test repaints the card through the app's own relang hooks after the refusal: a sentence that
// only survived until the next paint would pass a test that never repainted, which is how this hid before.
const assert = require('node:assert/strict');
const path = require('node:path');

require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await boot();
  await p.setViewportSize({ width: 320, height: 900 });
  const openAll = () => p.evaluate(() => { document.querySelectorAll('details').forEach((d) => { if (!d.open) d.open = true; }); });
  await openAll();
  const status = () => p.evaluate(() => {
    const e = document.getElementById('dxStatus261');
    return { text: (e.textContent || '').replace(/\s+/g, ' ').trim(), hidden: !!e.hidden };
  });
  const repaint = () => p.evaluate(() => { (window.__relang || []).forEach((f) => { try { f(); } catch (e) {} }); });

  // No cards yet: the refusal belongs in the card's line.
  const before = await p.evaluate(() => { try { return (JSON.parse(localStorage.getItem('vp-recall.v1') || '[]') || []).length; } catch (e) { return -1; } });
  assert.equal(before, 0, 'this check starts with no cards, which is what the refusal is about');
  await p.evaluate(() => { document.getElementById('dxExport261').click(); });
  await p.waitForTimeout(400);
  assert.deepEqual(await status(), { text: 'No cards to export.', hidden: false }, 'an empty export says so in the card');

  // And it survives the repaint that a language switch causes.
  await repaint();
  await p.waitForTimeout(200);
  assert.equal((await status()).text, 'No cards to export.', 'the refusal is still there after the card repaints');

  // Import one card, which clears the message and lets the standing report return.
  await p.locator('#dxFile261').setInputFiles(path.join(__dirname, 'round9633-none-skipped.tsv'));
  await p.waitForTimeout(1100);
  assert.match((await status()).text, /^Ready to add /, 'choosing a file puts the standing report back');

  // Add the previewed card, so the export has something to write.
  await p.evaluate(() => { document.getElementById('dxAdd261').click(); });
  await p.waitForTimeout(600);
  assert.equal(await p.evaluate(() => (JSON.parse(localStorage.getItem('vp-recall.v1') || '[]') || []).length), 2, 'the two rows of the file were added');

  // Now the export runs: the card says what the button did.
  await p.evaluate(() => { document.getElementById('dxExport261').click(); });
  await p.waitForTimeout(500);
  assert.deepEqual(await status(), { text: 'TSV file saved', hidden: false }, 'a finished export says so in the card');

  assert.deepEqual(errors, []);
  console.log('PASS the deck export answers in its own card');
}).catch((e) => { console.error(e); process.exitCode = 1; });
