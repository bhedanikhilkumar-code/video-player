// Round 9614 (w2): the second-file offset had a range and no way back to zero.
//
// The field takes -600 to 600 seconds. Apply offset stores the number and repaints, and the only way to undo it was to
// type 0 into the field and press Apply again - the exact moment a person is already confused about why the lines do
// not match. A reset chip now sits beside Apply. It appears only while an offset is in force, so at zero it is not a
// control that changes nothing.
const assert = require('node:assert/strict');
const path = require('node:path');

require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await boot();
  const state = () => p.evaluate(() => {
    const chip = document.getElementById('paReset262');
    const box = chip.getBoundingClientRect();
    return {
      chipHidden: chip.hidden,
      chipPainted: box.width > 0 && box.height > 0,
      chipText: (chip.textContent || '').trim(),
      field: document.getElementById('paOffset262').value,
      rows: document.getElementById('paRows262').textContent,
      msg: (document.getElementById('paMsg262').textContent || '').replace(/\s+/g, ' ').trim(),
    };
  });
  for (const lang of ['en', 'hi']) {
    await p.evaluate((l) => { const s = JSON.parse(localStorage.getItem('vp-prefs.v1') || '{}'); s.lang = l; s.langPick360 = true; localStorage.setItem('vp-prefs.v1', JSON.stringify(s)); }, lang);
    await p.reload({ waitUntil: 'domcontentloaded' });
    await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 });
    await p.evaluate(() => { const c = document.getElementById('parallel262'); if (c && !c.open) c.open = true; });
    await p.locator('#trFile261').setInputFiles(path.join(__dirname, 'round9508-late.vtt'));
    await p.waitForTimeout(900);
    await p.locator('#paFile262').setInputFiles(path.join(__dirname, 'round9508-inside.vtt'));
    await p.waitForTimeout(900);

    // At zero there is nothing to reset, so the chip is not on the card.
    const zero = await state();
    assert.equal(zero.chipHidden, true, lang + ': no reset chip while the offset is zero');
    assert.equal(zero.chipPainted, false, lang + ': and it takes no space on the card');
    assert.equal(zero.field, '0', lang + ': the field starts at zero');

    // An applied offset brings it out, labelled in the page's language.
    await p.fill('#paOffset262', '10');
    await p.click('#paApply262');
    await p.waitForTimeout(400);
    const applied = await state();
    assert.equal(applied.chipHidden, false, lang + ': the chip appears once an offset is in force');
    assert.equal(applied.chipPainted, true, lang + ': and it is painted');
    const wantLabel = await p.evaluate(() => window.T('Reset offset'));
    assert.equal(applied.chipText, wantLabel, lang + ': the chip carries the translated label "' + wantLabel + '"');
    assert.ok(applied.rows.indexOf('inside one') >= 0, lang + ': the offset did pair the lines (the reset has something to undo)');

    // Pressing it puts the offset back to zero and reapplies, so the pairs go back to what they were.
    await p.click('#paReset262');
    await p.waitForTimeout(400);
    const reset = await state();
    assert.equal(reset.field, '0', lang + ': the field is back to zero');
    assert.equal(reset.chipHidden, true, lang + ': the chip goes away again');
    assert.ok(reset.rows.indexOf('inside one') < 0, lang + ': the offset is no longer applied');
    assert.ok(!/10/.test(reset.msg) || reset.msg.indexOf(await p.evaluate(() => window.T('No overlapping second line.'))) >= 0, lang + ': and the card is back to its ordinary line');
  }
  assert.deepEqual(errors, []);
  console.log('PASS Reset offset clears the offset and only shows while there is one');
}).catch((e) => { console.error(e); process.exitCode = 1; });
