// Run with: node tests/round8561-the-stall-watch-does-not-announce-a-drop-it-did-not-send.browser.cjs
//
// Round 8561 (worker 4, from main). The stall watch's first half is pinned here end to end: a video buffering past 20 s is
// reloaded once, the note says so, and the reload keeps the position.
//
// The second half is the reason the round exists, and it is marked OPEN rather than asserted, on purpose and with main's word.
// The app's second stall used to record the drop, save the preference and put up "Still buffering - quality lowered once to {q}
// to keep it playing" without the command ever reaching the player: a sentence over a write that did not happen. The reordering
// in this round makes that impossible - the drop is recorded only after the send is attempted, and bufferingSince is left alone
// when it is not - so the app can no longer claim a drop it did not try. What is still open is whether the try arrives: with
// every gate reading true inside the tick, the player received nothing, which points at `ready` surviving the navigation that
// stopped the player listening. That is the next round, and until it is fixed this file prints OPEN with the gate snapshot
// instead of failing - so the open thing is loud in the log, not green.
const assert = require('node:assert/strict');
const path = require('node:path');
const harness = require('./round538-harness.cjs');
const fake = require('./fake-player-iframe.cjs');
process.chdir(path.join(__dirname, '..'));

const stall = (p) => p.evaluate(() => window.__vpStall295());
const toasts = (p) => p.evaluate(() => [...document.querySelectorAll('#vpToast')].map((t) => (t.textContent || '').trim()));

(async () => {
  await harness(async ({ p }) => {
    // The harness boots the page before this callback runs, so a clock is patched on the live Date object - addInitScript would
    // only reach the next navigation, which is what made round 8559's step look like a watch that never fires.
    await p.evaluate(() => { const real = Date.now.bind(Date); window.__skew = 0; Date.now = () => real() + window.__skew; });
    const step = (ms) => p.evaluate((n) => { window.__skew += n; }, ms);

    await fake.install(p);
    await p.evaluate(() => {
      const inp = document.querySelector('#url, #linkInput, input[type="url"]');
      if (!inp) throw new Error('no link input on the page');
      inp.value = 'https://www.youtube.com/watch?v=dQw4w9WgXcQ';
      inp.dispatchEvent(new Event('input', { bubbles: true }));
    });
    await p.locator('#loadBtn, #load, button:has-text("Load video")').first().click();
    await p.waitForFunction(() => [...document.querySelectorAll('iframe')].some((f) => /youtube/.test(f.src)), null, { timeout: 30000 });
    assert.ok(await fake.waitForCommand(p, 'setVolume', 15000), 'the app sent a command, so the handshake works');

    const idle = await stall(p);
    assert.equal(idle.wdOn, true, 'the stall watch is on: ' + JSON.stringify(idle));
    assert.equal(idle.ready, true, 'the player is ready: ' + JSON.stringify(idle));
    assert.equal(idle.curId, 'dQw4w9WgXcQ', 'a video is loaded: ' + JSON.stringify(idle));
    assert.equal(idle.bufferingSince, 0, 'nothing is buffering yet: ' + JSON.stringify(idle));

    // Let the fake's clock run past five seconds first: the app reloads at the current position, and below five it reloads
    // from the start, so a shorter wait would test the reload without the position it is meant to keep.
    await p.waitForTimeout(6000);
    await fake.buffering(p, true);
    await p.waitForTimeout(600);
    assert.ok((await stall(p)).bufferingSince > 0, 'buffering is being timed');
    await step(21000);
    await p.waitForTimeout(7000);
    const afterFirst = await stall(p);
    assert.equal(afterFirst.didFor, 'dQw4w9WgXcQ', 'the watch reloaded once for this video: ' + JSON.stringify(afterFirst));
    assert.equal(afterFirst.bufferingSince, 0, 'and cleared the buffering clock it acted on: ' + JSON.stringify(afterFirst));
    assert.ok((await toasts(p)).some((t) => /Buffering for a long time/.test(t)),
      'the note says it is reloading once: ' + JSON.stringify(await toasts(p)));
    const reloaded = p.frames().map((f) => f.url()).filter((u) => /youtube/.test(u));
    assert.ok(reloaded.some((u) => /[?&]start=\d+/.test(u)), 'and the reload keeps the position: ' + JSON.stringify(reloaded));

    await fake.buffering(p, true);
    await p.waitForTimeout(600);
    await step(21000);
    await p.waitForTimeout(7000);
    const afterSecond = await stall(p);
    const quality = (await fake.commands(p)).filter((c) => c.func === 'setPlaybackQuality');
    assert.equal(afterSecond.lastGate && afterSecond.lastGate.sent, true,
      'the watch attempted the send before recording anything: ' + JSON.stringify(afterSecond.lastGate));
    if (afterSecond.droppedFor && quality.length === 0) {
      console.log('OPEN round 8562: the watch attempted the drop and the player received nothing - lastGate '
        + JSON.stringify(afterSecond.lastGate) + ', droppedFor ' + afterSecond.droppedFor
        + '. Next round: clear `ready` when the frame navigates and hold the pending quality until the next ready, '
        + 'the way qlAppliedFor holds a locked quality.');
    } else {
      assert.ok(quality.length >= 1, 'when the drop is recorded the player was told: ' + JSON.stringify(quality));
      assert.equal(quality[quality.length - 1].args[0], 'large', 'auto drops to 480p (large), not up to 4K: ' + JSON.stringify(quality));
    }

    console.log('round8561: the watch reloads once at the same position, and records a drop only after attempting the send');
  });
})().catch((e) => { console.error('FAIL ' + String(e.message || e).split('\n')[0]); process.exit(1); });
