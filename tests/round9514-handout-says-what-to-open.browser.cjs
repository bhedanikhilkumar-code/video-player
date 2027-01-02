// Round 9514 (w2): the transcript handout offered a preview it could not build and named no file to open.
//
// Before anything is open it reads "Turn a selected range of your own captions into a readable text handout", then two
// empty line-number fields and three disabled buttons. It is the third card in this deck with the same gap - the
// subtitle workbench and caption calibration now say what to open - so it says it in the same words, driven by the
// same condition that disables the preview button.
const assert = require('node:assert/strict');
const path = require('node:path');

require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await boot();
  const cardText = () => p.evaluate(() => {
    const c = document.getElementById('handout263');
    const lines = [];
    c.querySelectorAll('p').forEach((el) => { if (el.offsetParent) lines.push((el.textContent || '').replace(/\s+/g, ' ').trim()); });
    return lines.join(' | ');
  });
  for (const lang of ['en', 'hi']) {
    await p.evaluate((l) => { const s = JSON.parse(localStorage.getItem('vp-prefs.v1') || '{}'); s.lang = l; s.langPick360 = true; localStorage.setItem('vp-prefs.v1', JSON.stringify(s)); }, lang);
    await p.reload({ waitUntil: 'domcontentloaded' });
    await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 });
    await p.evaluate(() => { const c = document.getElementById('handout263'); if (c && !c.open) c.open = true; });
    await p.waitForTimeout(400);

    const empty = await cardText();
    const wanted = await p.evaluate(() => window.T('No subtitle lines yet. Open a file in the transcript reader above; the handout is built from the lines you open there.'));
    assert.ok(empty.indexOf(wanted) >= 0, lang + ': the handout says what to open first (it reads: ' + empty + ')');

    await p.locator('#trFile261').setInputFiles(path.join(__dirname, 'round9508-late.vtt'));
    await p.waitForTimeout(1000);
    const loaded = await p.evaluate(() => {
      const need = document.getElementById('hoNeed263');
      return { hidden: need.hidden, text: need.textContent, preview: document.getElementById('hoPreview263').disabled };
    });
    assert.ok(loaded.hidden, lang + ': once lines are open the card stops explaining');
    assert.equal(loaded.text, '', lang + ': and keeps no leftover text');
    assert.equal(loaded.preview, false, lang + ': the preview button is usable with lines open');
  }
  assert.deepEqual(errors, []);
  console.log('PASS the transcript handout says what to open before it can build one');
}).catch((e) => { console.error(e); process.exitCode = 1; });
