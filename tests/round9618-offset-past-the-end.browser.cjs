// Round 9618 (w2): the offset sentence only covered one direction.
//
// Round 9613 made the card say when the offset pushed every line of the second file before the first file starts.
// The mirror case was silent: a large positive offset puts every line after the transcript ends, every row reads "No
// overlapping second line.", and the card shows only its counter - the same answer, and the same chance to read it as
// a verdict on the file rather than as what the offset did. The line now names the offset whichever way it moved it.
const assert = require('node:assert/strict');
const path = require('node:path');

require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await boot();
  const read = () => p.evaluate(() => ({
    msg: (document.getElementById('paMsg262').textContent || '').replace(/\s+/g, ' ').trim(),
    rows: [...document.querySelectorAll('#paRows262 > *')].map((e) => (e.textContent || '').trim()),
  }));
  const apply = async (v) => { await p.fill('#paOffset262', String(v)); await p.click('#paApply262'); await p.waitForTimeout(500); };
  for (const lang of ['en', 'hi']) {
    await p.evaluate((l) => { const s = JSON.parse(localStorage.getItem('vp-prefs.v1') || '{}'); s.lang = l; s.langPick360 = true; localStorage.setItem('vp-prefs.v1', JSON.stringify(s)); }, lang);
    await p.reload({ waitUntil: 'domcontentloaded' });
    await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 });
    await p.evaluate(() => { const c = document.getElementById('parallel262'); if (c && !c.open) c.open = true; });
    await p.locator('#trFile261').setInputFiles(path.join(__dirname, 'round9618-good-cues.vtt'));
    await p.waitForTimeout(900);
    await p.locator('#paFile262').setInputFiles(path.join(__dirname, 'round9618-far-cues.vtt'));
    await p.waitForTimeout(900);
    const past = await p.evaluate(() => window.T('The offset of {o} seconds moves every line in the second file after the first file ends, so no line has a partner to overlap with.'));
    const before = await p.evaluate(() => window.T('The offset of {o} seconds moves every line in the second file before the first file starts, so no line has a partner to overlap with.'));
    const none = await p.evaluate(() => window.T('No overlapping second line.'));

    // Every line pushed past the end of the transcript: the card says the offset did it.
    await apply(300);
    const after = await read();
    assert.equal(after.msg, past.replace('{o}', '300'), lang + ': a positive offset that clears the transcript is named ("' + after.msg + '")');
    assert.ok(after.rows.length && after.rows.every((r) => r.indexOf(none) >= 0), lang + ': and every row is still honestly empty');

    // The other direction still gets its own sentence, and only that one.
    await apply(-30);
    const beforeText = await read();
    assert.equal(beforeText.msg, before.replace('{o}', '-30'), lang + ': the negative direction keeps its own line');

    // An offset that still leaves lines overlapping says nothing about a wipe.
    await p.locator('#paFile262').setInputFiles(path.join(__dirname, 'round9508-inside.vtt'));
    await p.waitForTimeout(900);
    await apply(0.5);
    const partial = await read();
    assert.notEqual(partial.msg, past.replace('{o}', '0.5'), lang + ': a partial overlap is not called a wipe');
    assert.notEqual(partial.msg, before.replace('{o}', '0.5'), lang + ': in either direction');
    const counter = await p.evaluate(() => window.T('{n} lines · page {a} of {b}').replace('{n}', '2').replace('{a}', '1').replace('{b}', '1'));
    assert.equal(partial.msg, counter, lang + ': the counter is what shows');
  }
  assert.deepEqual(errors, []);
  console.log('PASS the offset sentence covers both directions');
}).catch((e) => { console.error(e); process.exitCode = 1; });
