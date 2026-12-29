// Round 9776 (w2): the cloze builder's Add button answered four things in toasts - nothing previewed, the 200-card cap, a
// duplicate, and a save that worked. The card's preview box carries its refusals (round 9761), but that box is the card's
// own text and is cleared on every keystroke, so the answers to Add get their own line.
//
// Each sentence is read with the thing it is about beside it: the stored card count after a save, and the preview box
// after a refusal, so a card that said "Card saved" while saving nothing would fail.
const assert = require('node:assert/strict');
const path = require('node:path');

const fixture = path.join(__dirname, 'round9748-past-the-end.srt');

require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 60000 });
  await p.locator('#trFile261').setInputFiles(fixture);
  await p.waitForTimeout(1200);

  const line = () => p.evaluate(() => {
    const e = document.getElementById('czMsg262');
    return e ? { text: (e.textContent || '').replace(/\s+/g, ' ').trim(), hidden: !!e.hidden } : null;
  });
  const cards = () => p.evaluate(() => { try { return (JSON.parse(localStorage.getItem('vp-recall.v1') || '[]') || []).length; } catch (e) { return -1; } });
  const build = (cue, phrase) => p.evaluate(([c, ph]) => {
    const sel = document.getElementById('czCue262');
    sel.value = String(c);
    sel.dispatchEvent(new Event('change', { bubbles: true }));
    const input = document.getElementById('czPhrase262');
    input.value = ph;
    input.dispatchEvent(new Event('input', { bubbles: true }));
    document.getElementById('czPreview262').click();
    return new Promise((res) => setTimeout(res, 700));
  }, [cue, phrase]);

  assert.notEqual(await line(), null, 'the card has a line for the Add answers');

  // Add is disabled until a preview exists, so its "Preview the card first." branch cannot be reached by a click - the
  // disabled button is the refusal there, and the sentence stays as the guard behind it.
  assert.equal(await p.evaluate(() => document.getElementById('czAdd262').disabled), true, 'Add is shut until a card is previewed');
  assert.deepEqual(await line(), { text: '', hidden: true }, 'and the line says nothing yet');

  // Preview, then add: the card says so and the card is stored.
  await build(0, 'Inside');
  await p.evaluate(() => { document.getElementById('czAdd262').click(); });
  await p.waitForTimeout(500);
  assert.deepEqual(await line(), { text: 'Card saved', hidden: false }, 'a saved cloze answers in the card');
  assert.equal(await cards(), 1, 'and it is stored');

  // The same card again: the duplicate is named, and nothing is added.
  await build(0, 'Inside');
  await p.evaluate(() => { document.getElementById('czAdd262').click(); });
  await p.waitForTimeout(500);
  assert.equal((await line()).text, 'This question and answer are already saved.', 'a duplicate names itself');
  assert.equal(await cards(), 1, 'and nothing was added');

  // Typing in the phrase clears the line, so an old answer cannot sit under a new attempt.
  await p.evaluate(() => {
    const input = document.getElementById('czPhrase262');
    input.value = 'the';
    input.dispatchEvent(new Event('input', { bubbles: true }));
  });
  await p.waitForTimeout(300);
  assert.deepEqual(await line(), { text: '', hidden: true }, 'a new attempt clears the old answer');

  assert.deepEqual(errors, []);
  console.log('PASS the cloze Add answers in the card');
}).catch((e) => { console.error(e); process.exitCode = 1; });
