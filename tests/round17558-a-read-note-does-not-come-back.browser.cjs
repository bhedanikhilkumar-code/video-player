// Round 17558 (w6): a note that has already been read does not come back after an answer.
//
// The toast keeps one line. A note that answers a press takes the line at once (round 9062), and the note it displaces is
// set aside and put back after the answer's time (round 8406), so a sentence nobody had read is not lost. That is right
// for a note raised a moment ago. It is wrong for a note that has been on the line long enough to read: measured on a
// phone profile, press the theme chip, wait for it to be read, press Q - and four seconds later the line reads
// "Theme: Day/Night" again, as if the theme had just changed.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  await p.addInitScript(() => {
    try { Object.defineProperty(navigator, 'hardwareConcurrency', { get: () => 2, configurable: true }); } catch (e) {}
    try { Object.defineProperty(navigator, 'deviceMemory', { get: () => 2, configurable: true }); } catch (e) {}
  });
  await p.setViewportSize({ width: 390, height: 844 });
  await boot();

  const line = () => p.evaluate(() => {
    const t = document.getElementById('vpToast');
    return t && !t.hidden && t.classList.contains('show') ? (t.textContent || '').replace(/\s+/g, ' ').trim() : '';
  });

  // The theme chip answers with its own sentence, and it is a real press - the same gesture a person makes. Its note is
  // short, so the press that displaces it is timed from when the sentence appears: the note is given a second on the
  // line first, which is what "already read" means here, and the whole cycle is retried if the note went before that.
  let first = '', answerText = '', later = '', cycles = 0;
  for (let attempt = 0; attempt < 4 && !later; attempt++) {
    cycles++;
    await p.click('#themeBtn', { timeout: 5000 });
    const appeared = await p.waitForFunction(() => {
      const t = document.getElementById('vpToast');
      return t && t.classList.contains('show') && /Theme/i.test(t.textContent || '');
    }, null, { timeout: 8000, polling: 60 }).then(() => true).catch(() => false);
    assert.equal(appeared, true, 'the theme chip must answer with its own sentence');
    await p.waitForTimeout(1000);
    first = await line();
    if (!/Theme/i.test(first)) { await p.waitForTimeout(600); continue; }

    // A press that answers takes the line, the way round 9062 promises.
    await p.keyboard.press('q');
    const answered = await p.waitForFunction(() => {
      const t = document.getElementById('vpToast');
      return t && t.classList.contains('show') && !/Theme/i.test(t.textContent || '');
    }, null, { timeout: 8000, polling: 60 }).then(() => true).catch(() => false);
    assert.equal(answered, true, 'the answer must take the line from the note it displaces');
    answerText = await line();

    // The answer keeps its time; then the line must not go back to the sentence that was already read.
    await p.waitForTimeout(3500);
    const seen = await line();
    if (/Theme/i.test(seen)) { later = seen; break; }
    await p.waitForTimeout(600);
  }
  assert.ok(!/Theme/i.test(later), 'a note that was already read must not come back: ' + JSON.stringify({ cycles, first, answerText, later }));
  console.log('a read note does not come back: ' + JSON.stringify({ first, answerText, later }));
});
