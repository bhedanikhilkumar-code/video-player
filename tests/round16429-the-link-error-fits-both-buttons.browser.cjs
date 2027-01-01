// GUARD-BUDGET: 180 s - it boots the page twice (English, then Hindi) and reads the link box's error line.
// Run: node tests/round16429-the-link-error-fits-both-buttons.browser.cjs
// Round 16429 (w16): the link box has two buttons, "+ Add to queue" and "+ Play next", and one sentence answered both of
// them: "No valid YouTube link found to add. Paste one or more full YouTube links." Under Play next that sentence names
// the wrong action. Measured at 390x844 on the base: with "not a link" in the box, Play next showed that sentence and
// did not make it an alert at all, so a reader heard nothing. One sentence now answers both buttons and it names no
// action of its own, and Play next goes through the same helper as Add to queue, which makes the line an alert.
const assert = require('node:assert/strict');

process.chdir(__dirname + '/..');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  const say = () => p.evaluate(() => {
    const e = document.getElementById('linkError');
    if (!e) return null;
    return { hidden: e.hidden, role: e.getAttribute('role'), text: (e.textContent || '').trim().replace(/\s+/g, ' ') };
  });
  const press = async (id) => {
    await p.evaluate(() => {
      const box = document.getElementById('linkInput');
      box.value = 'not a link';
      box.dispatchEvent(new Event('input', { bubbles: true }));
    });
    await p.locator(id).click();
    await p.waitForFunction(() => {
      const e = document.getElementById('linkError');
      return e && !e.hidden && (e.textContent || '').trim().length > 0;
    }, null, { timeout: 8000 });
    await p.waitForTimeout(300);
    return say();
  };

  await p.setViewportSize({ width: 390, height: 844 });
  await boot();
  await p.evaluate(() => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
  });
  await boot();
  await p.waitForTimeout(1200);

  const next = await press('#queueNextBtn');
  assert.ok(next && !next.hidden, 'Play next answers an invalid link with a visible line, got ' + JSON.stringify(next));
  assert.equal(next.role, 'alert', 'and the line is an alert, so a reader hears it, got ' + JSON.stringify(next));
  assert.ok(/no valid youtube link/i.test(next.text), 'and it says there is no valid link, got ' + JSON.stringify(next.text));
  assert.ok(!/to add/i.test(next.text), 'and it does not name the Add action under a Play next button, got ' + JSON.stringify(next.text));

  const add = await press('#queueBtn');
  assert.ok(add && !add.hidden, 'Add to queue answers the same link, got ' + JSON.stringify(add));
  assert.equal(add.text, next.text, 'both buttons say the same sentence, got ' + JSON.stringify([next.text, add.text]));

  // and in Hindi the sentence is Hindi, with no "to add" clause left in it
  await p.evaluate(() => {
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'hi', langPick360: true, lowFxHinted: true }));
  });
  await boot();
  await p.waitForTimeout(1200);
  const hi = await press('#queueNextBtn');
  assert.match(hi.text || '', /[\u0900-\u097F]/, 'the line is written in Hindi, got ' + JSON.stringify(hi.text));
  assert.ok(!/जोड़ने/.test(hi.text || ''), 'and it does not say "to add" under Play next, got ' + JSON.stringify(hi.text));

  console.log('PASS round16429: the link error is one sentence that fits both buttons, and Play next makes it an alert');
});
