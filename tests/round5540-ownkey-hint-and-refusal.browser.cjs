// The own-keys hint used to offer "! for mute" as its example while every letter, digit and mark
// was reserved, so following the hint was refused, and a key the picker cannot bind at all (F5)
// was refused with "already used by the app", which is not true.
//
// Refreshed for two later deliberate changes, so this file stops disagreeing with the app:
// round 5903 dropped the "! for mute" example from the hint (the picker no longer pretends that
//   key is free), and round 5905 turned the refusal into a takeover - a bound key now runs before
//   the app's own branch and the note names the shortcut it replaces.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, errors }) => {
  const hint = await p.evaluate(() => document.getElementById('xkHint280').textContent);
  assert.doesNotMatch(hint, /! for mute/, 'the hint no longer points at a key the app uses: ' + hint);
  assert.match(hint, /A key you pick is yours/, 'the hint keeps its promise in the current words: ' + hint);
  assert.match(hint, /takes over/, 'the hint says what happens when the app already uses the key: ' + hint);
  const toastText = async () => { await p.waitForSelector('#vpToast', { timeout: 4000 }).catch(() => {}); return p.evaluate(() => { const t = document.getElementById('vpToast'); return t ? t.textContent : ''; }); };
  const arm = async () => { await p.evaluate(() => { document.getElementById('scBox').open = true; document.getElementById('xkAct280').value = 'mute'; document.getElementById('xkSet280').click(); }); await p.waitForTimeout(250); };
  const chips = () => p.evaluate(() => document.getElementById('xkList280').textContent);
  // F5 cannot be bound, and must not be called a key the app already uses.
  await arm(); await p.keyboard.press('F5'); await p.waitForTimeout(400);
  assert.match(await toastText(), /single key/, await toastText());
  // A key the app already uses is taken over, and the note says which shortcut it replaces
  // (round 5905 - before it, this key was refused outright).
  await arm(); await p.keyboard.press('v'); await p.waitForTimeout(400);
  assert.match(await toastText(), /also runs/, await toastText());
  assert.match(await chips(), /V = Mute/, 'the takeover binding is kept: ' + await chips());
  // The mark the old hint named really binds now, and says what it replaces.
  await arm(); await p.keyboard.press('!'); await p.waitForTimeout(400);
  assert.match(await chips(), /! = Mute/, 'the punctuation key binds: ' + await chips());
  assert.deepEqual(errors, []);
  console.log('PASS the own-keys hint and the picker agree with the takeover behaviour');
});
