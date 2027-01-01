// Round 9761 (w2): the cloze builder refused a phrase that is not in the line with a toast and nothing else, so the card
// looked untouched once the toast faded - the same shape round 9759 fixed one card up (a refused line edit) and round
// 8203 fixed on the own-subtitle row. The reason goes in the box the preview would have filled, where it stays.
//
// The happy path is asserted too, because a card that refused everything would pass a refusal-only test: a phrase in the
// line fills the preview with a question and an answer, an upper-case phrase matches the line's own case (the line keeps
// its words, the answer keeps their case), and a valid phrase after a refusal replaces the refusal.
const assert = require('node:assert/strict');
const path = require('node:path');

const fixture = path.join(__dirname, 'round9748-past-the-end.srt');

require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 60000 });
  await p.locator('#trFile261').setInputFiles(fixture);
  await p.waitForTimeout(1200);

  const build = (cue, phrase) => p.evaluate(([c, ph]) => {
    const sel = document.getElementById('czCue262');
    sel.value = String(c);
    sel.dispatchEvent(new Event('change', { bubbles: true }));
    const input = document.getElementById('czPhrase262');
    input.value = ph;
    input.dispatchEvent(new Event('input', { bubbles: true }));
    document.getElementById('czPreview262').click();
    return new Promise((res) => setTimeout(() => res({
      box: (document.getElementById('czPreviewBox262') || {}).textContent.replace(/\s+/g, ' ').trim(),
      addDisabled: (document.getElementById('czAdd262') || {}).disabled
    }), 700));
  }, [cue, phrase]);

  // A phrase in the line: question with the blank, answer with the words.
  const good = await build(0, 'Inside');
  assert.match(good.box, /Question: ____ the video/, 'the question blanks the phrase: ' + good.box);
  assert.match(good.box, /Answer: Inside/, 'the answer keeps the phrase: ' + good.box);
  assert.equal(good.addDisabled, false, 'and the card can be added');

  // Upper case typed, the line's own case kept.
  const upper = await build(0, 'INSIDE');
  assert.match(upper.box, /Question: ____ the video/, 'an upper-case phrase still matches: ' + upper.box);
  assert.match(upper.box, /Answer: Inside/, 'and the answer keeps the line\u2019s own case: ' + upper.box);

  // Not in the line: the card says why, and the add stays shut.
  const bad = await build(0, 'zebra');
  assert.equal(bad.box, 'That word or phrase is not in this line.', 'a phrase that is not there is named in the card: ' + bad.box);
  assert.equal(bad.addDisabled, true, 'and the card cannot be added');

  // A good phrase after a refusal replaces the refusal.
  const again = await build(0, 'video');
  assert.match(again.box, /Question: Inside the ____/, 'the next good phrase replaces the refusal: ' + again.box);
  assert.equal(again.addDisabled, false, 'and the card can be added again');

  assert.deepEqual(errors, []);
}).catch((e) => { console.error(e); process.exitCode = 1; });
