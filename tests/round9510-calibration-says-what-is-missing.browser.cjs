// Round 9510 (w2): the caption calibration card promised a correction and never said what it was waiting for.
//
// Before anything is open it reads "Match two subtitle starts to the same moments in your video. Preview the linear
// timing correction, then apply it to the whole transcript", then two empty dropdowns and a disabled Preview button.
// Its neighbours in the same deck all say what to open first - "Open both subtitle files to compare.", "No eligible
// lines. Open captions with 3 to 32 space-separated words per line.", "Add at least two different questions... first."
// This card was the one that left the person to work it out.
const assert = require('node:assert/strict');
const path = require('node:path');

require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await boot();
  const cardText = () => p.evaluate(() => {
    const c = document.getElementById('calibration263');
    const lines = [];
    c.querySelectorAll('p').forEach((el) => { if (el.offsetParent) lines.push((el.textContent || '').replace(/\s+/g, ' ').trim()); });
    return lines.join(' | ');
  });
  for (const lang of ['en', 'hi']) {
    await p.evaluate((l) => { const s = JSON.parse(localStorage.getItem('vp-prefs.v1') || '{}'); s.lang = l; s.langPick360 = true; localStorage.setItem('vp-prefs.v1', JSON.stringify(s)); }, lang);
    await p.reload({ waitUntil: 'domcontentloaded' });
    await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 });
    await p.evaluate(() => { const c = document.getElementById('calibration263'); if (c && !c.open) c.open = true; });
    await p.waitForTimeout(400);

    // The disagreement this round is about: the card said what it would do, never what it needed.
    const empty = await cardText();
    const wanted = await p.evaluate(() => window.T('No subtitle lines yet. Open a file in the transcript reader above; calibration needs at least two lines.'));
    assert.ok(empty.indexOf(wanted) >= 0, lang + ': the card says what to open first (it reads: ' + empty + ')');

    // With lines open, the line steps out of the way and the preview button comes alive.
    await p.locator('#trFile261').setInputFiles(path.join(__dirname, 'round9508-late.vtt'));
    await p.waitForTimeout(1000);
    const loaded = await p.evaluate(() => {
      const need = document.getElementById('caNeed263');
      return { hidden: need.hidden, text: need.textContent, preview: document.getElementById('caPreview263').disabled };
    });
    assert.ok(loaded.hidden, lang + ': once two lines are open the card stops explaining');
    assert.equal(loaded.text, '', lang + ': and keeps no leftover text');
    assert.equal(loaded.preview, false, lang + ': the preview button is usable with lines open');
  }
  assert.deepEqual(errors, []);
  console.log('PASS caption calibration says what to open before it can do anything');
}).catch((e) => { console.error(e); process.exitCode = 1; });
