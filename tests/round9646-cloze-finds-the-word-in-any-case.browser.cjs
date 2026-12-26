// Round 9646 (w2): the cloze card refused a word that is in the line, in another case.
//
// It looked for the phrase with indexOf, so a caption reading "The Quick Brown Fox jumps." answered "That word or
// phrase is not in this line" to "brown" and to "quick brown" - both are in the line. A person typing a caption word
// types it in lower case, and the refusal is false in the one way a refusal must not be: it tells them to check a
// word that is right there.
//
// The search folds case now. The card keeps the line's own spelling in the answer, so the hidden word reads as the
// caption writes it rather than as it was typed.
const assert = require('node:assert/strict');
const path = require('node:path');

require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await boot();
  await p.setViewportSize({ width: 390, height: 900 });
  await p.evaluate(() => { document.querySelectorAll('details').forEach((d) => { if (!d.open) d.open = true; }); });
  await p.locator('#trFile261').setInputFiles(path.join(__dirname, 'round9646-case.vtt'));
  await p.waitForTimeout(2400);
  const tryIt = async (phrase) => {
    await p.evaluate(() => { const b = document.getElementById('czCue262'); b.value = '0'; b.dispatchEvent(new Event('change')); });
    await p.fill('#czPhrase262', phrase);
    await p.evaluate(() => document.getElementById('czPreview262').click());
    await p.waitForTimeout(300);
    return p.evaluate(() => ({
      box: (document.getElementById('czPreviewBox262').textContent || '').replace(/\s+/g, ' ').trim(),
      toast: (document.getElementById('vpToast') ? document.getElementById('vpToast').textContent : '').replace(/\s+/g, ' ').trim(),
    }));
  };
  const notIn = await p.evaluate(() => window.T('That word or phrase is not in this line.'));

  const exact = await tryIt('Brown');
  assert.match(exact.box, /The Quick ____ Fox jumps\./, 'the exact word is hidden: ' + JSON.stringify(exact.box));
  assert.match(exact.box, /Brown/, 'and kept as the answer');

  const lower = await tryIt('brown');
  assert.match(lower.box, /The Quick ____ Fox jumps\./, 'a lower-case word is found in the line: ' + JSON.stringify(lower.box));
  assert.match(lower.box, /Answer: Brown/, 'and the answer keeps the line spelling, not the typed one: ' + JSON.stringify(lower.box));

  const twoWords = await tryIt('quick brown');
  assert.match(twoWords.box, /The ____ Fox jumps\./, 'two lower-case words are found: ' + JSON.stringify(twoWords.box));

  const absent = await tryIt('zebra');
  assert.equal(absent.box, '', 'a word that is not there still builds nothing');
  assert.equal(absent.toast, notIn, 'and still says so: ' + JSON.stringify(absent.toast));

  assert.deepEqual(errors, []);
  console.log('PASS the cloze card finds the word in any case and keeps the line spelling');
}).catch((e) => { console.error(e); process.exitCode = 1; });
