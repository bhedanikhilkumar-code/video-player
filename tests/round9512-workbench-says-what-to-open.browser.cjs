// Round 9512 (w2): the subtitle workbench promised an edit and never said what to open.
//
// Before anything is open it reads "Edit text and timing in the transcript opened above, then save a new VTT file",
// then an empty line picker, empty fields and three disabled buttons. Every neighbour in the deck says what to open
// first - the calibration card even sends people here to save their work - and this card left the person to work it
// out. It now says it, and the line steps aside once there is a line to edit.
const assert = require('node:assert/strict');
const path = require('node:path');

require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await boot();
  const cardText = () => p.evaluate(() => {
    const c = document.getElementById('subtitleEdit262');
    const lines = [];
    c.querySelectorAll('p').forEach((el) => { if (el.offsetParent) lines.push((el.textContent || '').replace(/\s+/g, ' ').trim()); });
    return lines.join(' | ');
  });
  for (const lang of ['en', 'hi']) {
    await p.evaluate((l) => { const s = JSON.parse(localStorage.getItem('vp-prefs.v1') || '{}'); s.lang = l; s.langPick360 = true; localStorage.setItem('vp-prefs.v1', JSON.stringify(s)); }, lang);
    await p.reload({ waitUntil: 'domcontentloaded' });
    await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 });
    await p.evaluate(() => { const c = document.getElementById('subtitleEdit262'); if (c && !c.open) c.open = true; });
    await p.waitForTimeout(400);

    const empty = await cardText();
    const wanted = await p.evaluate(() => window.T('No subtitle lines yet. Open a file in the transcript reader above; the workbench edits the lines you open there.'));
    assert.ok(empty.indexOf(wanted) >= 0, lang + ': the workbench says what to open first (it reads: ' + empty + ')');

    await p.locator('#trFile261').setInputFiles(path.join(__dirname, 'round9508-late.vtt'));
    await p.waitForTimeout(1000);
    const loaded = await p.evaluate(() => {
      const need = document.getElementById('edNeed262');
      return { hidden: need.hidden, text: need.textContent, apply: document.getElementById('edApply262').disabled };
    });
    assert.ok(loaded.hidden, lang + ': once lines are open the card stops explaining');
    assert.equal(loaded.text, '', lang + ': and keeps no leftover text');
    assert.equal(loaded.apply, false, lang + ': the edit button is usable with lines open');
  }
  assert.deepEqual(errors, []);
  console.log('PASS the subtitle workbench says what to open before it can edit anything');
}).catch((e) => { console.error(e); process.exitCode = 1; });
