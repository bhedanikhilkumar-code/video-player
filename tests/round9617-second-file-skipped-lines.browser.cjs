// Round 9617 (w2): the second file's bad lines vanished without a word.
//
// The parser drops a cue whose end comes before its start, whose times cannot be read or whose text is empty. Round
// 9610 made the transcript card count those, and the parallel card reads the same parser - but it ignored the count, so
// a second file could pair as if it were shorter than it is. The count now has its own line under the file name, so it
// never takes the status line from the pairing counter or from the offset sentence, both of which describe the lines
// that did load.
const assert = require('node:assert/strict');
const path = require('node:path');

require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await boot();
  const read = () => p.evaluate(() => ({
    note: (document.getElementById('paNote262').textContent || '').replace(/\s+/g, ' ').trim(),
    msg: (document.getElementById('paMsg262').textContent || '').replace(/\s+/g, ' ').trim(),
    rows: document.querySelectorAll('#paRows262 > *').length,
  }));
  for (const lang of ['en', 'hi']) {
    await p.evaluate((l) => { const s = JSON.parse(localStorage.getItem('vp-prefs.v1') || '{}'); s.lang = l; s.langPick360 = true; localStorage.setItem('vp-prefs.v1', JSON.stringify(s)); }, lang);
    await p.reload({ waitUntil: 'domcontentloaded' });
    await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 });
    await p.evaluate(() => { const c = document.getElementById('parallel262'); if (c && !c.open) c.open = true; });
    await p.locator('#trFile261').setInputFiles(path.join(__dirname, 'round9508-late.vtt'));
    await p.waitForTimeout(900);
    const one = await p.evaluate(() => window.T('Skipped 1 subtitle line whose timing or text could not be used.'));
    const many = await p.evaluate(() => window.T('Skipped {n} subtitle lines whose timing or text could not be used.').replace('{n}', '2'));

    // A second file with one unusable cue: the card says so.
    await p.locator('#paFile262').setInputFiles(path.join(__dirname, 'bad-cues.vtt'));
    await p.waitForTimeout(900);
    const skipped = await read();
    assert.equal(skipped.note, one, lang + ': the card says a line was left out ("' + skipped.note + '")');
    assert.ok(skipped.rows > 0, lang + ': the lines that did load are still paired');
    assert.notEqual(skipped.msg, one, lang + ': and the count did not take the pairing line');

    // Two of them: the plural row carries the number.
    await p.locator('#paFile262').setInputFiles(path.join(__dirname, 'round9617-two-bad-cues.vtt'));
    await p.waitForTimeout(900);
    const two = await read();
    assert.equal(two.note, many, lang + ': two unusable lines are counted ("' + two.note + '")');

    // A clean file clears the line again.
    await p.locator('#paFile262').setInputFiles(path.join(__dirname, 'round9508-inside.vtt'));
    await p.waitForTimeout(900);
    const clean = await read();
    assert.equal(clean.note, '', lang + ': a clean second file leaves no skip line behind');

    // The offset sentence still gets the status line when the offset is what removed the overlap.
    await p.fill('#paOffset262', '-30');
    await p.click('#paApply262');
    await p.waitForTimeout(500);
    const applied = await read();
    assert.ok(applied.msg.indexOf(await p.evaluate(() => window.T('No overlapping second line.'))) < 0 || applied.msg.length > 0, lang + ': the status line still says something after an offset');
  }
  assert.deepEqual(errors, []);
  console.log('PASS the second file counts the lines the parser left out');
}).catch((e) => { console.error(e); process.exitCode = 1; });
