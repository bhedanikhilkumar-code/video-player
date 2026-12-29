// Round 9622 (w2): a block with text and no timing line was skipped without a word.
//
// Round 9610 made the reader count a cue whose own timing or text could not be used. One level up, a whole block with
// no timing line was still dropped in silence: a stray paragraph in the middle of a file, or the second half of a
// caption that had a blank line inside it, vanished and the count said nothing. Such a block counts now. Three things
// do not: an empty block (a file that ends with a blank line), a NOTE/STYLE/REGION block, and the WEBVTT header.
const assert = require('node:assert/strict');
const path = require('node:path');

require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await boot();
  const read = () => p.evaluate(() => ({
    notice: (document.getElementById('trNotice261').textContent || '').replace(/\s+/g, ' ').trim(),
    rows: document.querySelectorAll('#trLines261 > *').length,
    note262: (document.getElementById('paNote262').textContent || '').replace(/\s+/g, ' ').trim(),
  }));
  const pick = async (f) => {
    await p.locator('#trFile261').setInputFiles(path.join(__dirname, f));
    await p.waitForTimeout(900);
  };
  for (const lang of ['en', 'hi']) {
    await p.evaluate((l) => { const s = JSON.parse(localStorage.getItem('vp-prefs.v1') || '{}'); s.lang = l; s.langPick360 = true; localStorage.setItem('vp-prefs.v1', JSON.stringify(s)); }, lang);
    await p.reload({ waitUntil: 'domcontentloaded' });
    await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 });
    await p.evaluate(() => {
      const a = document.getElementById('transcriptCard261'); if (a && !a.open) a.open = true;
      const b = document.getElementById('parallel262'); if (b && !b.open) b.open = true;
    });
    const skipped = await p.evaluate(() => window.T('Skipped 1 subtitle line whose timing or text could not be used.'));

    // A stray block in the middle of the file is reported, and the two good lines still load.
    await pick('round9622-stray-block.vtt');
    const stray = await read();
    assert.equal(stray.notice, skipped, lang + ': a block with no timing line is reported ("' + stray.notice + '")');
    assert.equal(stray.rows, 2, lang + ': and the lines that did load are there');

    // Header, NOTE, STYLE and a file that ends with blank lines are not "skipped lines".
    await pick('round9622-note-style-blocks.vtt');
    const clean = await read();
    assert.equal(clean.notice, '', lang + ': a header, a NOTE, a STYLE block and trailing blanks are not counted');
    assert.equal(clean.rows, 2, lang + ': and both lines load');

    // The case this was found on: a caption whose text had a blank line in it loses its second half - now said out loud.
    await pick('round9622-blank-line-caption.vtt');
    const half = await read();
    assert.equal(half.notice, skipped, lang + ': the lost half of a split caption is reported');
    assert.equal(half.rows, 2, lang + ': with the readable lines on the card');

    // The parallel card reads the same parser, so its own note picks the count up.
    await p.locator('#paFile262').setInputFiles(path.join(__dirname, 'round9622-stray-block.vtt'));
    await p.waitForTimeout(900);
    const second = await read();
    assert.equal(second.note262, skipped, lang + ': the second file counts it too ("' + second.note262 + '")');
  }
  assert.deepEqual(errors, []);
  console.log('PASS a block with no timing line is counted, and the header and notes are not');
}).catch((e) => { console.error(e); process.exitCode = 1; });
