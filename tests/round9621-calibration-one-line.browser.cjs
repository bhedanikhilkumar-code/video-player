// Round 9621 (w2): with one line open, the calibration card said there were no lines.
//
// The card needs two anchors and says so when the transcript has fewer than two lines - but it used the sentence
// written for an empty transcript, so a person who had just opened a one-line file was told "No subtitle lines yet.
// Open a file in the transcript reader above" and sent to open a file they had already opened. Each state now says
// which one it is, and the way out is the same in both.
const assert = require('node:assert/strict');
const path = require('node:path');

require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await boot();
  const read = () => p.evaluate(() => ({
    need: (document.getElementById('caNeed263').textContent || '').replace(/\s+/g, ' ').trim(),
    hidden: document.getElementById('caNeed263').hidden,
    preview: document.getElementById('caPreview263').disabled,
  }));
  for (const lang of ['en', 'hi', 'gu']) {
    await p.evaluate((l) => { const s = JSON.parse(localStorage.getItem('vp-prefs.v1') || '{}'); s.lang = l; s.langPick360 = true; localStorage.setItem('vp-prefs.v1', JSON.stringify(s)); }, lang);
    await p.reload({ waitUntil: 'domcontentloaded' });
    await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 });
    await p.evaluate(() => { const c = document.getElementById('calibration263'); if (c && !c.open) c.open = true; });
    const empty = await p.evaluate(() => window.T('No subtitle lines yet. Open a file in the transcript reader above; calibration needs at least two lines.'));
    const single = await p.evaluate(() => window.T('Only one subtitle line is open. Calibration compares two, so open a file with at least two lines in the transcript reader above.'));

    // No file: the sentence for an empty transcript, unchanged.
    const none = await read();
    assert.equal(none.need, empty, lang + ': an empty transcript keeps its own sentence');
    assert.equal(none.preview, true, lang + ': and preview waits');

    // One line: the card says a line is open, not that none is.
    await p.locator('#trFile261').setInputFiles(path.join(__dirname, 'round9621-one-cue.vtt'));
    await p.waitForTimeout(900);
    const one = await read();
    assert.equal(one.need, single, lang + ': one line gets its own sentence ("' + one.need + '")');
    assert.equal(one.hidden, false, lang + ': and it is on the card');
    assert.equal(one.preview, true, lang + ': preview still waits for two anchors');
    assert.notEqual(one.need, empty, lang + ': it does not claim the transcript is empty');

    // Two lines: the card is ready and says nothing.
    await p.locator('#trFile261').setInputFiles(path.join(__dirname, 'round9618-good-cues.vtt'));
    await p.waitForTimeout(900);
    const two = await read();
    assert.equal(two.hidden, true, lang + ': two lines need no explanation');
    assert.equal(two.preview, false, lang + ': and preview is ready');
  }
  assert.deepEqual(errors, []);
  console.log('PASS the calibration card tells one line from none');
}).catch((e) => { console.error(e); process.exitCode = 1; });
