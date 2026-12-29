// GUARD-BUDGET: 70 s - one boot, two files chosen through the card's own input; measured on this box 2026-12-27
// Round 15031 (lane w17): the deck preview says how many rows its list leaves out.
//
// Measured on main: choosing a TSV file of eight valid rows answered "Ready to add 8." above a list of five questions and
// never said the other three were missing, so the person checking a file before adding it saw a list that did not match
// the count above it. The list now ends with the number of rows it leaves out; a file whose rows all fit is unchanged.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
require('./local-fixture.cjs')();
require('./round538-harness.cjs')(async ({ p, boot }) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'w17-preview-'));
  const eight = path.join(dir, 'eight.tsv');
  fs.writeFileSync(eight, '"Question"\t"Answer"\n' + Array.from({ length: 8 }, (_, i) => '"Q' + (i + 1) + '"\t"A' + (i + 1) + '"').join('\n') + '\n');
  const three = path.join(dir, 'three.tsv');
  fs.writeFileSync(three, '"Question"\t"Answer"\n' + Array.from({ length: 3 }, (_, i) => '"T' + (i + 1) + '"\t"B' + (i + 1) + '"').join('\n') + '\n');

  await p.evaluate(() => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], later: [], favs: [], hist: [] }));
  });
  await boot();
  await p.waitForFunction(() => window.__vpMainOk325 === true, null, { timeout: 60000 });
  await p.waitForTimeout(1200);
  await p.evaluate(() => { document.querySelectorAll('details').forEach(d => { d.open = true; }); });
  await p.waitForTimeout(500);

  const read = () => p.evaluate(() => {
    const st = document.getElementById('dxStatus261'), ul = document.getElementById('dxPreview261');
    const lis = ul ? Array.from(ul.querySelectorAll('li')).map(li => (li.textContent || '').trim()) : [];
    return { line: st ? (st.textContent || '').trim() : '', rows: lis };
  });

  await p.setInputFiles('#dxFile261', eight);
  await p.waitForTimeout(1300);
  const big = await read();
  console.log('eight-row file: ' + JSON.stringify(big));
  assert.ok(/Ready to add 8/.test(big.line), 'the card did not count the eight rows in the file: ' + JSON.stringify(big.line));
  const listed = big.rows.filter(t => /^Q\d+$/.test(t)).length;
  const cut = big.rows.filter(t => !/^Q\d+$/.test(t));
  const named = cut.length === 1 && /(^|\D)3(\D|$)/.test(cut[0]);
  assert.ok(listed === 8 || named,
    'the preview listed ' + listed + ' of the 8 rows the line promised and never said the other ' + (8 - listed) + ' were left out: ' + JSON.stringify(big.rows));

  await p.setInputFiles('#dxFile261', three);
  await p.waitForTimeout(1300);
  const small = await read();
  console.log('three-row file: ' + JSON.stringify(small));
  assert.ok(/Ready to add 3/.test(small.line), 'the card did not count the three rows in the file: ' + JSON.stringify(small.line));
  assert.equal(small.rows.filter(t => /^T\d+$/.test(t)).length, 3, 'a file of three rows lost a row from the list: ' + JSON.stringify(small.rows));
  assert.ok(!small.rows.some(t => /not shown here/.test(t)), 'a list that is not cut still says rows are left out: ' + JSON.stringify(small.rows));
  console.log('PASS: the preview names the rows it leaves out, and a short list stays as it was.');
});
