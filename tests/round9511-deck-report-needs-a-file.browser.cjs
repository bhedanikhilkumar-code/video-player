// Round 9511 (w2): the deck exchange reported a preview of a file that had not been chosen.
//
// Opening the card with no file read "Ready to add 0; skipped 0 invalid, duplicate or over-limit rows." above an empty
// list. Every number in it was true and none of it was useful: there was no file to add rows from, and the line said
// nothing about what to do. A report belongs to the file it reports on, so it now waits for one.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await boot();
  const status = () => p.evaluate(() => {
    const el = document.getElementById('dxStatus261');
    return { hidden: el.hidden, text: (el.textContent || '').replace(/\s+/g, ' ').trim() };
  });
  for (const lang of ['en', 'hi']) {
    await p.evaluate((l) => { const s = JSON.parse(localStorage.getItem('vp-prefs.v1') || '{}'); s.lang = l; s.langPick360 = true; localStorage.setItem('vp-prefs.v1', JSON.stringify(s)); }, lang);
    await p.reload({ waitUntil: 'domcontentloaded' });
    await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 });
    await p.evaluate(() => { const c = document.getElementById('deckExchange261'); if (c && !c.open) c.open = true; });
    await p.waitForTimeout(400);

    // The disagreement: a preview report for a file nobody chose.
    const empty = await status();
    assert.ok(empty.hidden, lang + ': no preview report before a file is chosen (it read "' + empty.text + '")');
    assert.equal(empty.text, '', lang + ': and no report text behind it');

    // A chosen file still gets its report, in the same words.
    const tsv = path.join(os.tmpdir(), 'round9511-cards.tsv');
    fs.writeFileSync(tsv, 'Question\tAnswer\tVideo\tTime\nWhat is 2+2?\tFour\t\t0\n', 'utf8');
    await p.locator('#dxFile261').setInputFiles(tsv);
    await p.waitForTimeout(900);
    const read = await status();
    const wanted = await p.evaluate(() => window.T('Ready to add {a}; skipped {b} invalid, duplicate or over-limit rows.').replace('{a}', 1).replace('{b}', 0));
    assert.ok(!read.hidden, lang + ': a chosen file gets its preview report');
    assert.equal(read.text, wanted, lang + ': with the count of the file that was read');
  }
  assert.deepEqual(errors, []);
  console.log('PASS the deck exchange reports on a file, not on nothing');
}).catch((e) => { console.error(e); process.exitCode = 1; });
