// Round 13130 (w2): the night cap starts when the app says it starts.
//
// The app's own words, on the night volume card: "Night volume: between 10 pm and 7 am the sound is capped at the level picked
// here", and the toast when it comes on says "volume capped at {n}% until 7 am". The rule is a clock boundary, so the cap has to
// take effect at 10 pm, not at the next time the app happens to look.
//
// It looked every 30 seconds (app-1: setInterval(nightTick, 30000)), so between 22:00:00 and the next tick the sound was still
// playing at the daytime level while the app would have said the cap was on. Measured on the tip with the page clock driven:
// at 21:59:45 the player is sent 90, at 22:00:05 - fifteen seconds into the cap - it is still 90, and 40 only arrives at the
// next tick. This guard pins that: the player must be sent the capped level within a second of 10 pm.
//
// What this does not measure: the morning boundary. It is the same transition in the same function, but a guard cannot jump the
// page clock across nine hours without re-arming the app's timer, so measuring it here would measure the jump rather than the
// app. The fix is the same scheduling for both boundaries, and the evening one is the proof.
const assert = require('node:assert/strict');
const fake = require('./fake-player-iframe.cjs');

require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await fake.install(p);
  // 21:59:45, forty-five seconds before the cap is due. The clock is installed before the app boots so the app's own
  // `new Date().getHours()` is the pinned hour from its first paint.
  await p.clock.install({ time: new Date('2026-12-21T21:59:45') });
  await p.evaluate(() => {
    const pr = JSON.parse(localStorage.getItem('vp-prefs.v1') || '{}');
    pr.volume = 90; pr.volCeil = 100; pr.nightVol = 40;
    localStorage.setItem('vp-prefs.v1', JSON.stringify(pr));
  });
  await boot();
  await p.evaluate(() => {
    const i = document.getElementById('linkInput');
    i.value = 'https://www.youtube.com/watch?v=dQw4w9WgXcQ';
    i.dispatchEvent(new Event('input', { bubbles: true }));
    document.getElementById('loadBtn').click();
  });
  await p.waitForTimeout(3000);

  const vols = async () => (await fake.commands(p)).filter((c) => c.func === 'setVolume').map((c) => c.args[0]);
  const label = () => p.evaluate(() => (document.getElementById('volLabel') || {}).textContent);

  assert.equal(await p.evaluate(() => new Date().getHours()), 21, 'the page clock is before ten, so the cap is not due yet');
  const before = await vols();
  assert.ok(before.includes(90), 'before ten the player is asked for the daytime level (' + JSON.stringify(before) + ')');
  assert.doesNotMatch(await label(), /night cap/i, 'and the label names no night cap yet (' + (await label()) + ')');

  // fifteen seconds into the cap
  await p.clock.runFor(20000);
  assert.equal(await p.evaluate(() => new Date().getHours()), 22, 'the page clock is now past ten');
  const after = await vols();
  assert.ok(after.includes(40), 'the player is asked for the capped level by 22:00:05, not at the next half-minute tick (' + JSON.stringify(after) + ')');
  assert.match(await label(), /night cap/i, 'and the label says why the sound is lower (' + (await label()) + ')');

  assert.deepEqual(errors, []);
  console.log('PASS the night cap starts at ten o\'clock: fifteen seconds into the cap the player has been asked for the capped level and the label names it, rather than waiting for the next half-minute look');
}).catch((e) => { console.error(e); process.exitCode = 1; });
