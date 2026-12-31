// Round 9542 (w2): the card says, before you try, which keys it cannot give you.
//
// Round 9541 made the card refuse any key the shortcut sheet already gives a job to, which means the card can only
// swap its own twelve actions - every single key the sheet prints is taken (V is search-with-your-voice). A person
// who presses V should not have to work out why: the sentence under the heading names the rule, in the same words as
// the refusal that follows it ("another job").
const assert = require('node:assert/strict');

require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await boot();
  await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 });
  await p.evaluate(() => {
    document.querySelectorAll('.sec-collapsed').forEach((s) => { const t = s.querySelector('.sec-toggle'); if (t) t.click(); });
    const c = document.getElementById('keymapCard'); if (c) c.open = true;
  });
  await p.waitForTimeout(600);

  const desc = () => p.evaluate(() => ((document.querySelector('#keymapCard .r239-desc') || {}).textContent || '').replace(/\s+/g, ' ').trim());
  const msg = () => p.evaluate(() => ((document.getElementById('kmMsg') || {}).textContent || '').replace(/\s+/g, ' ').trim());

  const en = await desc();
  assert.match(en, /swaps with it/, 'the description still explains the swap: ' + en);
  assert.match(en, /another job stays where it is/, 'and it says a key another job holds stays put: ' + en);

  // The refusal says the same thing in the same words, so the two read as one rule.
  await p.evaluate(() => { const b = document.querySelector('#kmGrid .km-key[data-act="play"]'); if (b) b.click(); });
  await p.keyboard.press('v');
  await p.waitForTimeout(400);
  const refused = await msg();
  assert.match(refused, /kept by the player for another job/, 'the refusal names the same job: ' + refused);

  // On a Hindi page the sentence is Hindi, like the rest of the card.
  await p.evaluate(() => window.__vpSetLangOnce('hi'));
  await p.waitForFunction(() => document.documentElement.lang === 'hi', null, { timeout: 15000 });
  await p.waitForTimeout(800);
  const hi = await desc();
  assert.ok(/[\u0900-\u097F]/.test(hi), 'the description is Hindi on a Hindi page ("' + hi + '")');
  assert.match(hi, /काम/, 'and the Hindi sentence names the other job too ("' + hi + '")');

  assert.deepEqual(errors, []);
  console.log('PASS the card says which keys it keeps, in the page\'s language');
}).catch((e) => { console.error(e); process.exitCode = 1; });
