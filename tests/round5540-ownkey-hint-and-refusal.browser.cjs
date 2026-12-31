// The own-keys hint used to offer "! for mute" as its example while every letter, digit and mark
// was reserved, so following the hint was refused, and a key the picker cannot bind at all (F5)
// was refused with "already used by the app", which is not true.
//
// Refreshed for two later deliberate changes, so this file stops disagreeing with the app:
// round 5903 dropped the "! for mute" example from the hint (the picker no longer pretends that
//   key is free), and round 5905 turned the refusal into a takeover - a bound key now runs before
//   the app's own branch and the note names the shortcut it replaces.
// The hint stopped listing example bindings on purpose: it promises what a key does instead
// (yours, it takes over a built-in until you remove it, and the page must be focused), so do not
// put an example back here - the picker would have to keep that example free forever.
//
// The refusal note keeps the line for its own couple of seconds, so the takeover note that
// follows it arrives late instead of replacing it. This file waits for the note it wants rather
// than reading the line a fixed 400ms after the press, which read the previous note and failed.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, errors }) => {
  const hint = await p.evaluate(() => document.getElementById('xkHint280').textContent);
  assert.doesNotMatch(hint, /! for mute/, 'the hint no longer points at a key the app uses: ' + hint);
  assert.match(hint, /A key you pick is yours/, 'the hint keeps its promise in the current words: ' + hint);
  assert.match(hint, /takes over/, 'the hint says what happens when the app already uses the key: ' + hint);
  assert.match(hint, /click outside the video first/, 'the hint still says the page has to be focused: ' + hint);
  const toastText = async () => { await p.waitForSelector('#vpToast', { timeout: 4000 }).catch((e) => { throw new Error('round5540-ownkey-hint-and-refusal: the toast never appeared within its timeout - the text this helper returns is that toast, so a timeout here is the finding, not a slow box: ' + e.message); }); return p.evaluate(() => { const t = document.getElementById('vpToast'); return t ? t.textContent : ''; }); };
  const arm = async () => { await p.evaluate(() => { document.getElementById('scBox').open = true; document.getElementById('xkAct280').value = 'mute'; document.getElementById('xkSet280').click(); }); await p.waitForTimeout(250); };
  const chips = () => p.evaluate(() => document.getElementById('xkList280').textContent);
  const waitFor = async (read, re, what) => {
    const deadline = Date.now() + 8000;
    let last = '';
    while (Date.now() < deadline) {
      last = await read();
      if (re.test(last)) return last;
      await p.waitForTimeout(100);
    }
    assert.fail('waited 8s for ' + what + ', never saw it; the last reading was: ' + last);
  };
  const waitForToast = (re, what) => waitFor(toastText, re, what);
  const waitForChips = (re, what) => waitFor(chips, re, what);
  // F5 cannot be bound, and must not be called a key the app already uses.
  await arm(); await p.keyboard.press('F5');
  await waitForToast(/single key/, 'the refusal of a key that is not a single key');
  // A key the app already uses is taken over, and the note says which shortcut it replaces
  // (round 5905 - before it, this key was refused outright).
  await arm(); await p.keyboard.press('v');
  await waitForToast(/also runs/, 'the takeover note for a key the app already uses');
  await waitForChips(/V = Mute/, 'the takeover binding to be listed');
  // The mark the old hint named really binds now, and says what it replaces.
  await arm(); await p.keyboard.press('!');
  await waitForChips(/! = Mute/, 'the punctuation key to be listed as a binding');
  assert.deepEqual(errors, []);
  console.log('PASS the own-keys hint and the picker agree with the takeover behaviour');
});
