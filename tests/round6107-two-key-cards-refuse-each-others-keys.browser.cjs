// Round 6107 fix (w2): the app has two places to give an action a key - Customize shortcuts and
// "Your own keys" right below it. A key moved in Customize shortcuts is run before the other
// card's binding, so a binding made in the other card for the same letter never fired while its
// chip went on claiming the key. Each card now refuses a key the other one has already taken.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  const fresh = async (prefs) => {
    await boot();
    await p.evaluate((pr) => {
      localStorage.clear();
      localStorage.setItem('vp-tour.v1', '1');
      localStorage.setItem('vp-prefs.v1', JSON.stringify(Object.assign({ lang: 'en', langPick360: true, lowFxHinted: true }, pr)));
    }, prefs);
    await boot();
  };
  const arm = async (act) => {
    await p.evaluate((a) => {
      const c = document.getElementById('keymapCard'); if (c && !c.open) c.open = true;
      const b = document.querySelector('#kmGrid .km-key[data-act="' + a + '"]'); if (b) b.click();
    }, act);
  };

  // 1. the Customize shortcuts card must not take a key the reader gave to their own action
  await fresh({ xkeys280: { mute: 'v' } });
  await arm('play');
  await p.keyboard.press('v');
  await p.waitForTimeout(200);
  const kmMsg = await p.evaluate(() => document.getElementById('kmMsg').textContent);
  assert.equal(await p.evaluate(() => localStorage.getItem('vp-keymap.v1')), null, 'the key the reader already gave to Mute is not taken: ' + kmMsg);
  assert.match(kmMsg, /V/, 'the message names the key: ' + kmMsg);
  const chip = await p.evaluate(() => document.querySelector('#kmGrid .km-key[data-act="play"]').textContent);
  assert.equal(chip, 'K', 'play keeps the key it had: ' + chip);

  // 2. and the Your own keys card must not take a key Customize shortcuts has moved
  await fresh({});
  await p.evaluate(() => localStorage.setItem('vp-keymap.v1', JSON.stringify({ play: 'v' })));
  await boot();
  await p.evaluate(() => {
    const sc = document.getElementById('scBox'); if (sc && !sc.open) sc.open = true;
    document.getElementById('xkAct280').value = 'mute';
    document.getElementById('xkSet280').click();
  });
  await p.keyboard.press('v');
  await p.waitForTimeout(400);
  const xk = await p.evaluate(() => ({
    saved: JSON.parse(localStorage.getItem('vp-prefs.v1') || '{}').xkeys280 || {},
    toast: (document.getElementById('vpToast') || {}).textContent || '',
    chips: document.getElementById('xkList280').textContent
  }));
  assert.equal(xk.saved.mute, undefined, 'Mute does not take the key Play or pause was moved to: ' + JSON.stringify(xk.saved));
  assert.match(xk.toast, /Play or pause/, 'the note names the action that owns the key: ' + xk.toast);
  assert.ok(!/V = Mute/.test(xk.chips), 'no chip claims the refused key: ' + xk.chips);
  console.log('PASS the two key cards refuse a key the other one already has');
});
