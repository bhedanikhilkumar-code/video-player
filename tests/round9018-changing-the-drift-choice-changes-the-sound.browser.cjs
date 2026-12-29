// Round 9018: the sleep card's "After the timer" row can start Rain, Ocean or White noise when the timer
// ends, for thirty minutes. Picking a different chip while that sound was already playing changed only
// the next timer's choice: Off left the sound running, and a different sound left the old one playing
// under a card that showed the new one chosen. The choice applies to the sound that is playing now.
//
// Driver from 8801/9016/9017: ?sleep=1 arms the session, the file loops so the timer has something to
// stop, and the drift chip is set from the card's own row.
const assert = require('node:assert/strict');

require('./round445-harness.cjs')(async ({ p, pick, files, origin, errors }) => {
  await p.goto(origin + '/?sleep=1');
  await p.waitForFunction(() => window.__vpMainOk325 && window.__vpLocalQueue443, null, { timeout: 60000 });
  await p.waitForTimeout(400);
  assert.equal(await p.evaluate(() => !!window.__vpSleepSess279), true, 'the sleep door armed a session');

  await p.evaluate(() => document.querySelector('#sleepAfterChips300 [data-k="rain"]').click());
  await pick([files[0]]);
  await p.waitForTimeout(500);
  await p.evaluate(() => { const v = document.querySelector('#lpVideo'); v.loop = true; v.currentTime = 1; v.play(); });
  await p.waitForTimeout(1200);
  await p.waitForFunction(() => !!document.getElementById('sleepMore') && !document.getElementById('sleepMore').hidden, null, { timeout: 90000 });

  const rain = await p.evaluate(() => ({ playing: window.__vpAmb270.playing(), k: (JSON.parse(localStorage.getItem('vp-prefs.v1') || '{}').r269 || {}).amb && JSON.parse(localStorage.getItem('vp-prefs.v1') || '{}').r269.amb.k }));
  assert.equal(rain.playing, true, 'the timer started the chosen sound, got ' + JSON.stringify(rain));
  assert.equal(rain.k, 'rain', 'and it is the one that was chosen, got ' + JSON.stringify(rain));

  // A different chip while it plays: the card says Ocean, so Ocean is what should be heard.
  await p.evaluate(() => document.querySelector('#sleepAfterChips300 [data-k="ocean"]').click());
  await p.waitForTimeout(700);
  const ocean = await p.evaluate(() => ({ playing: window.__vpAmb270.playing(), k: (JSON.parse(localStorage.getItem('vp-prefs.v1') || '{}').r269 || {}).amb && JSON.parse(localStorage.getItem('vp-prefs.v1') || '{}').r269.amb.k }));
  assert.equal(ocean.playing, true, 'choosing another sound keeps a sound playing, got ' + JSON.stringify(ocean));
  assert.equal(ocean.k, 'ocean', 'and the sound playing is the one the card shows chosen, got ' + JSON.stringify(ocean));

  // Off: the card says nothing plays after the timer, so nothing should be playing now.
  await p.evaluate(() => document.querySelector('#sleepAfterChips300 [data-k=""]').click());
  await p.waitForTimeout(700);
  const off = await p.evaluate(() => ({ playing: window.__vpAmb270.playing() }));
  assert.equal(off.playing, false, 'choosing Off stops the sound that is playing, got ' + JSON.stringify(off));
  assert.deepEqual(errors, [], 'no page errors');
  console.log('PASS 9018: changing the drift choice changes the sound that is playing, and Off stops it');
});
