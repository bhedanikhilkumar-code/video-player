// Round 9420: the storage card's size figures are characters, because that is the unit this browser enforces for
// localStorage - 5,200,000 characters of 100,000-character chunks went in and the next was refused, where a byte count
// would have refused at about half. The helper's parameter was named `bytes` while every caller passed characters, so a
// well-meaning fix would double every figure on the card and tell a person with room left that they are full. This pins
// the figure for a value of known length.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  const KEY = 'vp-probe9420.v1';       // 15 characters
  const CHARS = 123456;                // the value
  const TOTAL = KEY.length + CHARS;    // 123471 characters, which is what the card must measure
  // the ladder keeps one decimal below 10240 and none above it, so this is whole KB
  const expected = (TOTAL / 1024).toFixed(0) + ' KB';    // 121 KB
  const doubled = (TOTAL * 2 / 1024).toFixed(0) + ' KB';  // 241 KB - what a byte count would print
  await boot();
  await p.evaluate(({ k, n }) => {
    localStorage.clear();
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    localStorage.setItem(k, 'x'.repeat(n));
  }, { k: KEY, n: CHARS });
  await p.reload();
  await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 });
  await p.waitForTimeout(900);
  const card = await p.evaluate(() => {
    const rows = document.getElementById('storageRows298');
    const sum = document.getElementById('storageSum298');
    return { rows: rows ? rows.textContent : '(no rows)', sum: sum ? sum.textContent : '(no sum)' };
  });
  // Round 9446: the card writes a non-breaking space between the number and its unit, on purpose - it is what stops
  // "125 KB" splitting across a line and leaving the unit alone on the next one. A guard that compares against a plain
  // space reads that as a different figure. Normalise the card's text here; do not "fix" the card back to a plain space.
  const rowsText = card.rows.replace(/\u00a0/g, ' ');
  const sumText = card.sum.replace(/\u00a0/g, ' ');
  assert.ok(rowsText.indexOf(expected) >= 0, 'the entry of known length reads ' + expected + ': ' + JSON.stringify(rowsText.slice(0, 300)));
  assert.equal(rowsText.indexOf(doubled), -1, 'and it is not the doubled byte figure ' + doubled + ': ' + JSON.stringify(rowsText.slice(0, 300)));
  // the total line sums every entry, so it is not the single figure - it must still be in the same unit and ladder
  const total = await p.evaluate(() => { let t = 0; for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (!k || k.indexOf('vp-') !== 0) continue; t += k.length + String(localStorage.getItem(k) || '').length; } return window.__vpSize9485(t); });
  assert.ok(sumText.indexOf(total) >= 0, 'the total line uses the same unit (' + total + '): ' + JSON.stringify(sumText));
  assert.equal(sumText.indexOf((Number(total.replace(/[^0-9.]/g, '')) * 2).toFixed(0)), -1, 'and is not doubled: ' + JSON.stringify(sumText));
  // the same convention at the top of the ladder: a million characters is one megabyte-ish, not two
  const mb = await p.evaluate(() => window.__vpSize9485(1048576) + '|' + window.__vpSize9485(524288));
  assert.equal(mb, '1.0 MB|512 KB', 'the unit ladder reads characters as the quota does: ' + mb);
  console.log('PASS the storage card counts characters (' + expected + ' for ' + TOTAL + ' characters)');
}).catch(e => { console.error(e); process.exitCode = 1; });
