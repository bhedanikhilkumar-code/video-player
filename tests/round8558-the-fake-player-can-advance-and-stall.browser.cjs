// Run with: node tests/round8558-the-fake-player-can-advance-and-stall.browser.cjs
//
// Round 8558 (worker 4, from worker 12 through main). The fake YouTube player answered the handshake and then reported one
// infoDelivery and nothing else, so from the app's side a stalled player and a playing one looked the same: the time never
// moved. A watch on a stalled player could only be read in the source, never driven.
//
// It ticks now, and it can be told to stop and start again. This guard drives all three states through the app: the clock
// advances, it stops when the player stalls, and it advances again when it resumes.
const assert = require('node:assert/strict');
const path = require('node:path');
const harness = require('./round538-harness.cjs');
const fake = require('./fake-player-iframe.cjs');
process.chdir(path.join(__dirname, '..'));

(async () => {
  await harness(async ({ p }) => {
    await fake.install(p);
    await p.evaluate(() => {
      const inp = document.querySelector('#url, #linkInput, input[type="url"]');
      if (!inp) throw new Error('no link input on the page');
      inp.value = 'https://www.youtube.com/watch?v=dQw4w9WgXcQ';
      inp.dispatchEvent(new Event('input', { bubbles: true }));
    });
    const load = p.locator('#loadBtn, #load, button:has-text("Load video")').first();
    assert.ok(await load.count(), 'the page has a control that loads a link');
    await load.click();
    await p.waitForFunction(() => [...document.querySelectorAll('iframe')].some((f) => /youtube/.test(f.src)), null, { timeout: 30000 });

    // The handshake is already proved by a command arriving: the app only sends one after it believes the player is ready.
    const cmd = await fake.waitForCommand(p, 'setVolume', 15000);
    assert.ok(cmd, 'the app sent a command, so the handshake still works');

    await p.waitForTimeout(1200);
    const first = await fake.time(p);
    await p.waitForTimeout(1200);
    const second = await fake.time(p);
    assert.ok(typeof first === 'number' && typeof second === 'number', 'the fake reports a clock: ' + first + ', ' + second);
    assert.ok(second > first, 'the clock advances while the player is playing: ' + first + ' -> ' + second);

    await fake.stall(p);
    const stalledAt = await fake.time(p);
    await p.waitForTimeout(1500);
    const stillAt = await fake.time(p);
    assert.equal(stillAt, stalledAt, 'a stalled player stops reporting movement: ' + stalledAt + ' -> ' + stillAt);

    await fake.resume(p);
    await p.waitForTimeout(1500);
    const resumed = await fake.time(p);
    assert.ok(resumed > stillAt, 'and it moves again when it resumes: ' + stillAt + ' -> ' + resumed);

    console.log('round8558: the fake player advances, stalls and resumes, so a watch on a stalled player can be driven');
  });
})().catch((e) => { console.error('FAIL ' + String(e.message || e).split('\n')[0]); process.exit(1); });
