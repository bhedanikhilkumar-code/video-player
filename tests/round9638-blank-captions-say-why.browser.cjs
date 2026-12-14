// Round 9638 (w2): a caption file whose lines have no text was reported as a file with nothing in it.
//
// A real SRT produces this: a timing line with nothing under it, or a line that is only spaces. The parser drops
// those cues (round 9610 added a count for the case where some lines survive), and when every line is dropped the
// card said "No readable subtitle lines found in x.vtt" - the sentence written for a file that has no lines at all.
// The person's captions are there and blank, which is a different problem with a different next step, and the
// parser already knew how many it dropped.
//
// Driven in the app with two files: three cues with no text, and three cues whose text is only spaces.
const assert = require('node:assert/strict');
const path = require('node:path');

require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await boot();
  await p.setViewportSize({ width: 390, height: 900 });
  await p.evaluate(() => { document.querySelectorAll('details').forEach((d) => { if (!d.open) d.open = true; }); });
  const notice = () => p.evaluate(() => (document.getElementById('trNotice261').textContent || '').replace(/\s+/g, ' ').trim());

  for (const [file, name] of [['round9638-blank.vtt', 'round9638-blank.vtt'], ['round9638-spaces.vtt', 'round9638-spaces.vtt']]) {
    await p.locator('#trFile261').setInputFiles(path.join(__dirname, file));
    await p.waitForTimeout(1800);
    const text = await notice();
    assert.match(text, /has a timing line but no text/, name + ': the notice names the reason: ' + JSON.stringify(text));
    assert.ok(text.indexOf(name) >= 0, name + ': and names the file: ' + JSON.stringify(text));
    assert.ok(!/No readable subtitle lines found/.test(text), name + ': it is not the sentence for an empty file: ' + JSON.stringify(text));
    assert.match(text, /No file is open/, name + ': and says what is open now: ' + JSON.stringify(text));
  }

  for (const [lang, pattern] of [['hi', /[\u0900-\u097F]/], ['gu', /[\u0A80-\u0AFF]/]]) {
    await p.evaluate((l) => { const s = JSON.parse(localStorage.getItem('vp-prefs.v1') || '{}'); s.lang = l; s.langPick360 = true; localStorage.setItem('vp-prefs.v1', JSON.stringify(s)); }, lang);
    await p.reload({ waitUntil: 'domcontentloaded' });
    await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 });
    await p.evaluate(() => { document.querySelectorAll('details').forEach((d) => { if (!d.open) d.open = true; }); });
    await p.locator('#trFile261').setInputFiles(path.join(__dirname, 'round9638-blank.vtt'));
    await p.waitForTimeout(1800);
    const text = await notice();
    assert.match(text, pattern, lang + ': the notice reads in the page language: ' + JSON.stringify(text));
    assert.ok(text.indexOf('round9638-blank.vtt') >= 0, lang + ': and still names the file');
  }

  assert.deepEqual(errors, []);
  console.log('PASS a caption file with no text says so instead of calling itself empty');
}).catch((e) => { console.error(e); process.exitCode = 1; });
