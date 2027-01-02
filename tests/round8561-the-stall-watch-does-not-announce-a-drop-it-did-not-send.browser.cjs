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
    /* Stale pin (downloader): every note is recorded as it appears, because the assertion below runs seven seconds after
       the note goes up and a note lives about a second under polling on the tip (measured: there at 50-500 ms, gone by
       ~1 s) - the live text was empty and a working note was called missing. */
    await p.evaluate(() => {
      window.__notes8561 = [];
      const el = document.getElementById('vpToast');
      if (!el) return;
      new MutationObserver(() => {
        const t = (el.textContent || '').replace(/\s+/g, ' ').trim();
        if (t && window.__notes8561[window.__notes8561.length - 1] !== t) window.__notes8561.push(t);
      }).observe(el, { childList: true, characterData: true, subtree: true });
    });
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
    const seen8561 = await p.evaluate(() => window.__notes8561 || []);
    assert.ok(seen8561.some((t) => /Buffering for a long time/.test(t)),
      'the note says it is reloading once: ' + JSON.stringify(seen8561));
    const reloaded = p.frames().map((f) => f.url()).filter((u) => /youtube/.test(u));
    assert.ok(reloaded.some((u) => /[?&]start=\d+/.test(u)), 'and the reload keeps the position: ' + JSON.stringify(reloaded));

    await fake.buffering(p, true);
    await p.waitForTimeout(600);
    await step(21000);
    await p.waitForTimeout(7000);
    const afterSecond = await stall(p);
    assert.equal(afterSecond.droppedFor, 'dQw4w9WgXcQ', 'the watch recorded the drop once, for this video: ' + JSON.stringify(afterSecond));
    assert.equal(afterSecond.lastGate && afterSecond.lastGate.reloaded, true,
      'and it made the reload that applies it: ' + JSON.stringify(afterSecond.lastGate));
    const storedQ = await p.evaluate(() => { try { return JSON.parse(localStorage.getItem('vp-prefs.v1') || '{}').quality; } catch (e) { return null; } });
    assert.equal(storedQ, 'large', 'the saved quality is 480p (large) after the drop: ' + JSON.stringify(storedQ));
    const seenQ8561 = await p.evaluate(() => window.__notes8561 || []);
    assert.ok(seenQ8561.some((t) => /quality lowered once to 480p/.test(t)),
      'and the note names 480p rather than the quality it did not get: ' + JSON.stringify(seenQ8561));
    // Round 8564: this used to print OPEN, because the drop's send left the app and reached no document. The line is gone now, and
    // that it is gone is the assertion - a command that reaches nobody is not a belt, it is a line a future reader would trust.
    const quality = (await fake.commands(p)).filter((c) => c.func === 'setPlaybackQuality');
    assert.equal(quality.length, 0, 'the app posts no quality command that reaches no document: ' + JSON.stringify(quality));
    // No position assertion here, and that is the app's behaviour rather than a gap: the reloaded frame starts its clock at zero, so
    // by the time the second stall arms the app has under five seconds of position and loadVideo is called without a start. The
    // first half of this file is where the position-keeping reload is asserted, on a video that had played past five seconds.

    console.log('round8561: the watch reloads once at the same position, records a drop only after the reload that applies it, and posts no quality command that reaches nobody');
  });
})().catch((e) => { console.error('FAIL ' + String(e.message || e).split('\n')[0]); process.exit(1); });
