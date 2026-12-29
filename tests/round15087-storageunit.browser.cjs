/* Round 15087 (w3-storage): the storage card says which unit its sizes are in, and that unit is the quota's. */
require('./round538-harness.cjs')(async ({ p }) => {
  const assert = require('node:assert/strict');
  const TEXT = 'हिंदी पाठ '.repeat(300);   // 3000 characters, about 9000 bytes of UTF-8

  await p.evaluate((t) => {
    localStorage.clear(); sessionStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-notes.v1', JSON.stringify({ dQw4w9WgXcQ: t }));
  }, TEXT);
  await p.reload({ waitUntil: 'load', timeout: 60000 });
  await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 60000 });

  const got = await p.evaluate(() => {
    const card = document.getElementById('storageCard298');
    if (!card) return { noCard: true };
    card.scrollIntoView();
    const hint = (document.getElementById('storageHint298') || {}).textContent || '';
    const rows = [...((document.getElementById('storageRows298') || {}).children || [])].map((li) => li.textContent.replace(/\s+/g, ' ').trim());
    const raw = localStorage.getItem('vp-notes.v1') || '';
    const key = 'vp-notes.v1';
    const chars = key.length + raw.length;
    const bytes = new TextEncoder().encode(key + raw).length;
    return { hint, notesRow: rows.find((r) => /Notes/.test(r)) || '', chars, bytes };
  });
  assert.ok(!got.noCard, 'the storage card is on the page');

  // the row's number is the character count, which is what the quota is measured in
  const wantChars = (got.chars / 1024).toFixed(got.chars < 10240 ? 1 : 0) + ' KB';
  const wantBytes = (got.bytes / 1024).toFixed(got.bytes < 10240 ? 1 : 0) + ' KB';
  assert.ok(got.notesRow.includes(wantChars), 'the row counts characters, the unit the quota uses (' + wantChars + '): ' + got.notesRow);
  assert.ok(!got.notesRow.includes(wantBytes) || wantBytes === wantChars, 'and it is not counting bytes behind a character count (' + wantBytes + '): ' + got.notesRow);

  // and the card says so, because "KB" alone reads as bytes
  assert.match(got.hint, /character/i, 'the card names the unit its numbers are in: ' + got.hint);
  assert.equal((got.hint.match(/character/gi) || []).length, 1, 'and it names the unit once, not stacked: ' + got.hint);
  console.log('PASS the storage card counts characters, the unit the browser quota uses, and says so');
});
