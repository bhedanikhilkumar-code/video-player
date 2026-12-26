// Round 9543 (w2): the keyboard practice card offers the keys the person actually has.
//
// Measured on main: move Play to C in Customize shortcuts and the practice card - the one card whose job is to teach
// the player's shortcuts - still offered K as the answer for "Play or pause", and K now runs Captions. Pressing the
// person's own key still counted as right, because the keymap forwards a moved key as the default it replaced, so
// only the label was wrong; that is exactly the kind of wrong that teaches a key the player no longer answers to.
const assert = require('node:assert/strict');

require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await boot();
  await p.evaluate(() => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
  });
  await boot();
  await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 });
  await p.evaluate(() => {
    document.querySelectorAll('.sec-collapsed').forEach((s) => { const t = s.querySelector('.sec-toggle'); if (t) t.click(); });
    document.querySelectorAll('details').forEach((d) => { d.open = true; });
  });
  await p.waitForTimeout(800);

  const chips = () => p.evaluate(() => [].map.call(document.querySelectorAll('#practiceChoices .chip'), (b) => (b.textContent || '').trim()));
  const feedback = () => p.evaluate(() => ((document.getElementById('practiceFeedback') || {}).textContent || '').replace(/\s+/g, ' ').trim());
  const question = () => p.evaluate(() => ((document.getElementById('practiceQuestion') || {}).textContent || '').replace(/\s+/g, ' ').trim());

  assert.match(await question(), /Play or pause/, 'the first question is Play or pause');
  assert.equal((await chips())[0], 'K', 'the pad starts on the default key');

  // Move Play to C: a swap with Captions, which takes K.
  await p.evaluate(() => { const b = document.querySelector('#kmGrid .km-key[data-act="play"]'); if (b) b.click(); });
  await p.keyboard.press('c');
  await p.waitForTimeout(500);
  const after = await chips();
  assert.equal(after[0], 'C', 'the answer chip for Play or pause names the key Play has now (chips: ' + after.join(',') + ')');
  assert.equal(after[2], 'K', 'and the Captions chip names K, which Captions has now (chips: ' + after.join(',') + ')');

  // The person presses their own key on the pad: still right, because the keymap forwards it. The key is sent to the
  // pad itself (the help panel is not on screen in this harness), which is where a real press lands once the pad has
  // the focus.
  await p.evaluate(() => {
    const pad = document.getElementById('practicePad');
    pad.dispatchEvent(new KeyboardEvent('keydown', { key: 'c', code: 'KeyC', bubbles: true, cancelable: true }));
  });
  await p.waitForTimeout(400);
  assert.equal(await feedback(), 'Correct. The real player was not changed.', 'the key the person actually has is the right answer');

  // The other side of the same rule: K is Captions now, and the pad says so instead of counting it as Play.
  await p.evaluate(() => document.getElementById('practiceReset').click());
  await p.waitForTimeout(250);
  await p.evaluate(() => {
    const pad = document.getElementById('practicePad');
    pad.dispatchEvent(new KeyboardEvent('keydown', { key: 'k', code: 'KeyK', bubbles: true, cancelable: true }));
  });
  await p.waitForTimeout(400);
  assert.equal(await feedback(), 'Try again. This shortcut is for: Captions toggle', 'K now answers Captions, which is the action K runs');

  // A chip is the other way in, and it answers the same action.
  await p.evaluate(() => document.getElementById('practiceReset').click());
  await p.waitForTimeout(300);
  await p.evaluate(() => { const c = document.querySelectorAll('#practiceChoices .chip')[0]; if (c) c.click(); });
  await p.waitForTimeout(300);
  assert.equal(await feedback(), 'Correct. The real player was not changed.', 'tapping the chip answers Play or pause too');

  // A language switch keeps the person's key on the chip.
  await p.evaluate(() => window.__vpSetLangOnce('hi'));
  await p.waitForFunction(() => document.documentElement.lang === 'hi', null, { timeout: 15000 });
  await p.waitForTimeout(800);
  const hiChips = await chips();
  assert.equal(hiChips[0], 'C', 'on a Hindi page the chip still names the key Play has ("' + hiChips.join(',') + '")');

  assert.deepEqual(errors, []);
  console.log('PASS the practice card offers the keys the person has, in the page\'s language');
}).catch((e) => { console.error(e); process.exitCode = 1; });
