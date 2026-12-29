// Round 9649 (w2): pressing Apply without touching anything said "Line updated".
//
// The workbench's Apply always reported an update, so opening a line and pressing Apply told the person "Line updated.
// Save VTT to keep your changes." - about a line that was not changed, and about a file that was not marked edited
// (measured: asking for another file afterwards raised no unsaved-edits warning). Two false claims in one sentence.
//
// It says "Nothing changed on this line." now, and a real edit still says the line was updated.
const assert = require('node:assert/strict');
const path = require('node:path');

require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await boot();
  await p.setViewportSize({ width: 390, height: 900 });
  await p.evaluate(() => { document.querySelectorAll('details').forEach((d) => { if (!d.open) d.open = true; }); });
  await p.locator('#trFile261').setInputFiles(path.join(__dirname, 'round9646-case.vtt'));
  await p.waitForTimeout(2200);
  const msg = () => p.evaluate(() => (document.getElementById('edMsg262').textContent || '').replace(/\s+/g, ' ').trim());
  const apply = async () => { await p.evaluate(() => document.getElementById('edApply262').click()); await p.waitForTimeout(500); };

  await apply();
  assert.equal(await msg(), await p.evaluate(() => window.T('Nothing changed on this line.')), 'an untouched line is not called updated');

  await p.fill('#edText262', 'The Quick Brown Fox runs.');
  await apply();
  assert.equal(await msg(), await p.evaluate(() => window.T('Line updated. Save VTT to keep your changes.')), 'a real edit still says the line was updated');

  await apply();
  assert.equal(await msg(), await p.evaluate(() => window.T('Nothing changed on this line.')), 'pressing it again says nothing changed');

  // The sentence has to read in the other two languages.
  for (const [lang, script] of [['hi', /[\u0900-\u097F]/], ['gu', /[\u0A80-\u0AFF]/]]) {
    const said = await p.evaluate((l) => {
      const s = JSON.parse(localStorage.getItem('vp-prefs.v1') || '{}');
      s.lang = l; s.langPick360 = true; localStorage.setItem('vp-prefs.v1', JSON.stringify(s));
      return null;
    }, lang);
    await p.reload({ waitUntil: 'domcontentloaded' });
    await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 });
    const text = await p.evaluate(() => window.T('Nothing changed on this line.'));
    assert.match(text, script, lang + ': the sentence reads in the page language: ' + JSON.stringify(text));
  }

  assert.deepEqual(errors, []);
  console.log('PASS an untouched line is not called updated');
}).catch((e) => { console.error(e); process.exitCode = 1; });
