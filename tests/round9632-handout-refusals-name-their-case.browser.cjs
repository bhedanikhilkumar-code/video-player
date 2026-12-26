// Round 9632 (w2): five conditions, one sentence, in the transcript handout.
//
// "Choose a valid first and last line from the loaded transcript." answered an empty box, a first line below 1, a last
// line before the first, and a last line past the end of the file. A person asking for line 40 of a 2-line file was told
// their choice was not valid, with no number to check it against - the same defect as the cloze builder (9629) and the
// profile card (9631), and the case your sweep asked for: a limit told as a general instruction. The count is the one
// case here with a number to give, and it gives it.
const assert = require('node:assert/strict');
const path = require('node:path');

require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await boot();
  await p.setViewportSize({ width: 320, height: 900 });
  await p.evaluate(() => { document.querySelectorAll('details').forEach((d) => { if (!d.open) d.open = true; }); });
  const msg = () => p.evaluate(() => (document.getElementById('hoMsg263').textContent || '').replace(/\s+/g, ' ').trim());
  const tryIt = async (f, l) => {
    await p.fill('#hoFirst263', String(f));
    await p.fill('#hoLast263', String(l));
    await p.evaluate(() => document.getElementById('hoPreview263').click());
    await p.waitForTimeout(350);
    return msg();
  };
  for (const lang of ['en', 'hi', 'gu']) {
    await p.evaluate((l) => { const s = JSON.parse(localStorage.getItem('vp-prefs.v1') || '{}'); s.lang = l; s.langPick360 = true; localStorage.setItem('vp-prefs.v1', JSON.stringify(s)); }, lang);
    await p.reload({ waitUntil: 'domcontentloaded' });
    await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 });
    await p.evaluate(() => { document.querySelectorAll('details').forEach((d) => { if (!d.open) d.open = true; }); });
    await p.locator('#trFile261').setInputFiles(path.join(__dirname, 'round9618-good-cues.vtt'));
    await p.waitForTimeout(900);
    const want = {
      first: await p.evaluate(() => window.T('The first line is line 1 or later.')),
      order: await p.evaluate(() => window.T('The last line has to be the same as the first or after it.')),
      past: await p.evaluate(() => window.T('This file has {n} lines, so the last line cannot be past that.').replace('{n}', '2')),
    };

    assert.equal(await tryIt(0, 1), want.first, lang + ': a first line below 1 says where the first line starts');
    assert.equal(await tryIt(2, 1), want.order, lang + ': a last line before the first says the order');
    assert.equal(await tryIt(1, 40), want.past, lang + ': a last line past the end names how many lines the file has');
    assert.ok((await tryIt(1, 2)).indexOf(want.past) < 0, lang + ': a valid range is not refused');
  }
  assert.deepEqual(errors, []);
  console.log('PASS the handout names which of its faults it found, and the file says how many lines it has');
}).catch((e) => { console.error(e); process.exitCode = 1; });
