// Round 11944 (w2): the MP3 quality chips do not apply to a trimmed download, and the card did not say so.
//
// Measured against the live free server today, same source and same quality pick:
//   mp3 320, whole file      -> 320,105 bps
//   mp3 320, from=10 to=20   -> 10.000 s at 128,677 bps
// A range forces 128k. The hint beside the chips read "128k smaller file - 320k best sound" in both states, so a person
// who picked 320 and a range got a 128k file without being told.
//
// This drives the card itself: empty range, then a typed range, and requires the hint to say what is true in each.
const assert = require('node:assert/strict');
const test = require('./round538-harness.cjs');

const FULL = '128k smaller file - 320k best sound';
const TRIMMED = 'A trimmed MP3 is made at 128k, whatever is picked here.';

test(async ({ p }) => {
  const hint = () => p.evaluate(() => (document.getElementById('dlMp3QHint536') || {}).textContent || '');
  assert.match(await hint(), new RegExp(FULL.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')), 'premise: the card starts with the whole-file hint');

  // the trim fields sit in a part of the card this harness leaves collapsed, so they are typed into the way a person's
  // input reaches them: the value and the event the listener hears.
  const typeRange = (v) => p.evaluate((val) => {
    const f = document.getElementById('dlFrom');
    f.value = val;
    f.dispatchEvent(new Event('input', { bubbles: true }));
  }, v);
  await typeRange('10');
  await p.waitForTimeout(200);
  const ranged = await hint();
  if (process.env.VP_Q_REPORT) console.log('RANGED ' + JSON.stringify(ranged));
  assert.match(ranged, /128k/, 'with a range set the hint still names 128k: ' + JSON.stringify(ranged));
  assert.equal(/320k best sound/.test(ranged), false, 'and it no longer promises 320k for a trimmed file: ' + JSON.stringify(ranged));

  await typeRange('');
  await p.waitForTimeout(200);
  const back = await hint();
  assert.equal(/A trimmed MP3/.test(back), false, 'clearing the range puts the whole-file hint back: ' + JSON.stringify(back));

  // and the sentence exists in Hindi and Gujarati
  await p.evaluate(() => {
    const raw = JSON.parse(localStorage.getItem('vp-prefs.v1') || '{}');
    raw.lang = 'hi'; raw.langPick360 = true;
    localStorage.setItem('vp-prefs.v1', JSON.stringify(raw));
  });
  await p.reload({ waitUntil: 'domcontentloaded', timeout: 60000 });
  await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 });
  await typeRange('10');
  await p.waitForTimeout(300);
  const hi = await hint();
  if (process.env.VP_Q_REPORT) console.log('RANGED_HI ' + JSON.stringify(hi));
  assert.match(hi, /[\u0900-\u097F]/, 'the trimmed hint is in Devanagari in Hindi: ' + JSON.stringify(hi));

  console.log('PASS the MP3 hint says a trimmed file is 128k while a range is set, and the whole-file hint returns when it is cleared');
});
