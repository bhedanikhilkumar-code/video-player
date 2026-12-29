// Round 9511 (w2): the deck exchange reported a preview of a file that had not been chosen.
//
// Opening the card with no file read "Ready to add 0; skipped 0 invalid, duplicate or over-limit rows." above an empty
// list. Every number in it was true and none of it was useful: there was no file to add rows from, and the line said
// nothing about what to do. A report belongs to the file it reports on, so it now waits for one.
//
// Round 9778 (w2): this test used to pin the exact sentence, and round 9633 deliberately replaced that sentence's shape -
// so the test went red on main while the card was right, and stayed red. It asserts the relationship now: the number the
// report names is the number of rows the card is showing, and a file with a skipped row reads differently from a clean one.
// Copy is allowed to change; the report tracking the file is not.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await boot();
  const report = () => p.evaluate(() => {
    const el = document.getElementById('dxStatus261');
    const text = (el.textContent || '').replace(/\s+/g, ' ').trim();
    const items = document.querySelectorAll('#dxPreview261 li').length;
    const first = (text.match(/[0-9]+/) || [''])[0];
    return { hidden: el.hidden, text, items, first };
  });
  const pick = async (rows) => {
    const tsv = path.join(os.tmpdir(), 'round9511-' + rows.length + '.tsv');
    fs.writeFileSync(tsv, 'Question\tAnswer\tVideo\tTime\n' + rows.join('\n') + '\n', 'utf8');
    await p.locator('#dxFile261').setInputFiles(tsv);
    await p.waitForTimeout(900);
    return report();
  };

  for (const lang of ['en', 'hi']) {
    await p.evaluate((l) => { const s = JSON.parse(localStorage.getItem('vp-prefs.v1') || '{}'); s.lang = l; s.langPick360 = true; localStorage.setItem('vp-prefs.v1', JSON.stringify(s)); }, lang);
    await p.reload({ waitUntil: 'domcontentloaded' });
    await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 });
    await p.evaluate(() => { const c = document.getElementById('deckExchange261'); if (c && !c.open) c.open = true; });
    await p.waitForTimeout(400);

    // The disagreement this round was about: a preview report for a file nobody chose.
    const empty = await report();
    assert.ok(empty.hidden, lang + ': no preview report before a file is chosen (hidden=' + empty.hidden + ', text="' + empty.text + '")');
    assert.equal(empty.text, '', lang + ': and no report text behind it');

    // A clean file: the number the line names is the number of rows on screen.
    const clean = await pick(['What is 2+2?\tFour\t\t0', 'Name a colour\tBlue\t\t0']);
    assert.ok(!clean.hidden, lang + ': a chosen file gets its report');
    assert.equal(clean.items, 2, lang + ': both rows are listed');
    assert.equal(clean.first, String(clean.items), lang + ': and the report names that many rows, not another number (' + clean.text + ')');

    // A file with one unusable row: the report tracks what is on screen and reads differently from the clean one.
    const partly = await pick(['What is 3+3?\tSix\t\t0', 'Broken row with no answer\t\t\t0']);
    assert.ok(!partly.hidden, lang + ': a partly usable file still gets its report');
    assert.equal(partly.items, 1, lang + ': only the usable row is listed');
    assert.equal(partly.first, String(partly.items), lang + ': and the report names that many rows (' + partly.text + ')');
    assert.notEqual(partly.text, clean.text, lang + ': a skipped row is said, not swallowed');
  }
  assert.deepEqual(errors, []);
  console.log('PASS the deck exchange reports on a file, and the report tracks the file');
}).catch((e) => { console.error(e); process.exitCode = 1; });
