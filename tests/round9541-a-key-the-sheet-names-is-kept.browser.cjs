// Round 9541 (w2): a key the shortcut sheet already gives a job to is kept, whatever the hand-typed list says.
//
// Measured on main: the Customize shortcuts card refuses a key from a list typed by hand (KEPT), and the sheet has
// grown far past that list. "Back 10 seconds" accepted "[" - the sheet's own row still promised "[ / ]: back / forward
// 30 seconds", and the key did 10 instead, so a person's 30-second jump was silently gone while the help still said
// it was there. V (search your videos with your voice) and the whole symbol row were the same. The keys the sheet
// prints are read from the sheet now, and the refusal reuses the sentence it already had. The second half of this
// round is the sheet's own repaint: it read the keycap on screen and asked which action that key belonged to, so
// after a swap (both keys still some action's default) a second repaint swapped them back - and a language switch
// repaints twice, so the sheet fell back to the default letters in Hindi while the swap was still live.
const assert = require('node:assert/strict');

require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await boot();
  await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 });
  await p.evaluate(() => {
    document.querySelectorAll('.sec-collapsed').forEach((s) => { const t = s.querySelector('.sec-toggle'); if (t) t.click(); });
    document.querySelectorAll('details').forEach((d) => { d.open = true; });
  });
  await p.waitForTimeout(700);

  const sheet = () => p.evaluate(() => ((document.getElementById('sc3') || {}).textContent || '').replace(/\s+/g, ' ').trim());
  const msg = () => p.evaluate(() => ((document.getElementById('kmMsg') || {}).textContent || '').replace(/\s+/g, ' ').trim());
  const keys = () => p.evaluate(() => [].map.call(document.querySelectorAll('#kmGrid button'), (b) => (b.textContent || '').trim()));
  const arm = async (label) => {
    await p.evaluate((want) => {
      const b = [].slice.call(document.querySelectorAll('#kmGrid button')).filter((x) => (x.textContent || '').trim() === want)[0];
      if (b) b.click();
    }, label);
    await p.waitForTimeout(200);
  };
  const press = async (key) => { await p.keyboard.press(key); await p.waitForTimeout(400); };

  assert.equal(await sheet(), 'J / L: back / forward 10 seconds', 'the sheet starts on the default keys');

  // A key the sheet gives to a 30-second jump. The card used to take it and say nothing about the jump.
  await arm('J');
  await press('[');
  assert.equal(await msg(), '[ is kept by the player for another job.', 'the bracket is refused, not taken');
  assert.equal(await sheet(), 'J / L: back / forward 10 seconds', 'the sheet still promises the bracket for 30 seconds');
  assert.equal((await keys())[1], 'J', 'back 10 seconds still has its own key');

  // The voice-search key, which the sheet names in a sentence rather than in a " / " pair.
  await arm('J');
  await press('v');
  assert.equal(await msg(), 'V is kept by the player for another job.', 'the voice key is refused');

  // A symbol row key.
  await arm('J');
  await press('@');
  assert.equal(await msg(), '@ is kept by the player for another job.', 'a symbol the sheet uses is refused');

  // The card's real job still works: two of its own actions swap, and the sheet follows the swap.
  await arm('J');
  await press('l');
  assert.equal(await msg(), 'Back 10 seconds: L - Forward 10 seconds swapped with J', 'two of the card\'s own actions swap');
  assert.equal(await sheet(), 'L / J: back / forward 10 seconds', 'and the sheet follows the swap');

  // A language switch repaints the sheet twice. The swap has to survive both passes, or the sheet goes back to
  // naming the keys nobody has any more.
  await p.evaluate(() => window.__vpSetLangOnce('hi'));
  await p.waitForFunction(() => document.documentElement.lang === 'hi', null, { timeout: 15000 });
  await p.waitForTimeout(800);
  const hiSheet = await sheet();
  assert.ok(/^L \/ J:/.test(hiSheet), 'the swap survives the language switch ("' + hiSheet + '")');
  assert.ok(!/J \/ L/.test(hiSheet), 'and the sheet does not go back to the default pair ("' + hiSheet + '")');

  // On a Hindi page the refusal is in Hindi, like the rest of the card.
  await p.evaluate(() => { const s = JSON.parse(localStorage.getItem('vp-prefs.v1') || '{}'); s.lang = 'hi'; s.langPick360 = true; localStorage.setItem('vp-prefs.v1', JSON.stringify(s)); });
  await p.reload({ waitUntil: 'domcontentloaded' });
  await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 });
  await p.evaluate(() => {
    document.querySelectorAll('.sec-collapsed').forEach((s) => { const t = s.querySelector('.sec-toggle'); if (t) t.click(); });
    document.querySelectorAll('details').forEach((d) => { d.open = true; });
  });
  await p.waitForTimeout(700);
  await arm('K');
  await press('[');
  const hi = await msg();
  assert.ok(/[\u0900-\u097F]/.test(hi), 'on a Hindi page the refusal is in Hindi ("' + hi + '")');

  assert.deepEqual(errors, []);
  console.log('PASS a key the shortcut sheet names is kept, in the page\'s language');
}).catch((e) => { console.error(e); process.exitCode = 1; });
