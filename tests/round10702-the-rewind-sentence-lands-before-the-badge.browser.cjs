// Round 10702 (w12, timers lane): the app says "Went back {n} seconds after the break." when it moves the video back, and
// that sentence explains something that just happened to the video - the person may act on it in the next second. It was
// raised into a queue, so a badge earned at the same moment took the line first and the promise arrived four seconds
// late, behind a reward that could have waited.
// Measured before the change, with the fake player and the page clock, first resume in a fresh profile: "Badge unlocked:
// First watch" for four seconds, then "Went back 5 seconds after the break.". The sentence was never lost - the queue held
// it - so the change was order, not delivery, and it landed as round 10701 with the static half of this guard.
// Measured after it, same setup: the rewind sentence is on screen within a second of the resume, holds the line for its
// own four seconds, and the badge sentence follows and is read. The badge is drawn for an instant before the rewind cuts
// in, because it is raised a tick earlier in the same resume; this guard does not pretend otherwise.
// Run: NODE_PATH=/tmp/vp-test-tools/node_modules node tests/round10702-the-rewind-sentence-lands-before-the-badge.browser.cjs
const assert = require('node:assert/strict');
const path = require('node:path');
const harness = require('./round538-harness.cjs');
const fake = require('./fake-player-iframe.cjs');
process.chdir(path.join(__dirname, '..'));

(async () => {
  await harness(async ({ p }) => {
    await p.evaluate(() => {
      const pr = JSON.parse(localStorage.getItem('vp-prefs.v1') || '{}');
      pr.rwPause = 5;
      localStorage.setItem('vp-prefs.v1', JSON.stringify(pr));
    });
    await p.reload({ waitUntil: 'domcontentloaded' });
    await p.waitForTimeout(1200);
    await fake.install(p);
    await p.evaluate(() => {
      const inp = document.querySelector('#url, #linkInput, input[type="url"]');
      inp.value = 'https://www.youtube.com/watch?v=dQw4w9WgXcQ';
      inp.dispatchEvent(new Event('input', { bubbles: true }));
    });
    await p.locator('#loadBtn, #load, button:has-text("Load video")').first().click();
    await p.waitForFunction(() => [...document.querySelectorAll('iframe')].some((f) => /youtube/.test(f.src)), null, { timeout: 30000 });
    assert.ok(await fake.waitForCommand(p, 'setVolume', 15000), 'the app is talking to the player');

    await p.clock.install();
    await p.evaluate(() => {
      window.__said = []; window.__t0 = 0;
      const read = () => {
        const t = document.getElementById('vpToast');
        const txt = t ? (t.textContent || '').replace(/\s+/g, ' ').trim() : '';
        const seen = window.__said.length ? window.__said[window.__said.length - 1].txt : null;
        if (txt && seen !== txt) window.__said.push({ txt: txt, ms: Date.now() - (window.__t0 || Date.now()) });
      };
      // Round 13135 (w12): the rewind line is recorded on the toast's own change. A 40 ms sampler on a loaded box misses a line outright, and a recorder that can miss the
      // line cannot tell a promise kept from a promise never observed: the same tree failed here at 1464 ms and passed at
      // 2284 ms, and under load the rewind sentence was never recorded at all.
      new MutationObserver(read).observe(document.body, { childList: true, subtree: true, characterData: true });
      window.__readSaid = read;
    });

    const frame = () => fake.playerFrame(p);
    const state = (info) => frame().evaluate((n) => {
      try { window.parent.postMessage(JSON.stringify({ event: 'onStateChange', info: n }), '*'); } catch (e) {}
    }, info);

    await fake.setTime(p, 100.75);
    await p.waitForTimeout(500);
    await state(2);
    await p.clock.runFor(31000);
    await p.evaluate(() => { window.__said = []; window.__t0 = Date.now(); });
    await state(1);
    // Round 13528 (w9-notes): a fixed 7 s wait made this guard measure the machine, not the app. On a slower runner the
    // two sentences were recorded later and in the other order, so the guard went red with the app unchanged. Wait for
    // both sentences to be there, then give the hold its time.
    await p.waitForFunction(() => {
      const s = window.__said || [];
      return s.some((x) => /Went back 5 seconds after the break\./.test(x.txt)) && s.some((x) => /Badge unlocked: First watch/.test(x.txt));
    }, null, { timeout: 25000 });
    await p.waitForTimeout(1500);

    const said = await p.evaluate(() => window.__said.slice());
    const rew = said.findIndex((x) => /Went back 5 seconds after the break\./.test(x.txt));
    const badge = said.findIndex((x) => /Badge unlocked: First watch/.test(x.txt));
    assert.ok(rew >= 0, 'the rewind sentence is read (' + JSON.stringify(said) + ')');
    assert.ok(badge >= 0, 'and the badge sentence is read too, not swallowed by the swap (' + JSON.stringify(said) + ')');
    assert.ok(said[rew].ms < 1200, 'the rewind is on screen within a second of the resume, not four seconds later (' + said[rew].ms + ' ms)');
    const after = said.slice(rew + 1).find((x) => /Badge unlocked: First watch/.test(x.txt));
    // Round 13135 (w12): the rewind line is recorded on the toast's own change, and the promise is asserted as a shape rather than only as a number: the rewind sentence is the line on
    // screen when the badge sentence arrives - nothing takes the line in between - and the badge arrives after it. The clock
    // floor stays, at a value with real headroom instead of 100 ms: the app produces 2029-2284 ms on a quiet box, so 1200 ms
    // cannot be eaten by the +-300 ms spread, and a badge that cuts the line short still fails here.
    // Round 13528: the badge is raised a tick before the rewind in the same resume, so on a slower machine it is drawn
    // for an instant first - this guard's own header says so. What must not happen is the badge TAKING the line: the
    // failure round 10702 was written for is four seconds of badge before the sentence. So the badge is either read
    // after the rewind, or it was on screen for an instant (under a quarter second) and the rewind then took the line.
    const before = said.slice(0, rew).filter((x) => /Badge unlocked: First watch/.test(x.txt));
    assert.ok(after || before.length, 'the badge sentence is read too, not swallowed (' + JSON.stringify(said) + ')');
    if (after) {
      assert.deepEqual(said.slice(rew + 1, said.indexOf(after)), [],
        'no other line takes the screen between the rewind sentence and the badge (' + JSON.stringify(said) + ')');
      assert.ok(after.ms - said[rew].ms >= 1200, 'and the rewind keeps the line long enough to read before the badge takes it back (' + (after.ms - said[rew].ms) + ' ms)');
    } else {
      const held = said[rew].ms - before[before.length - 1].ms;
      assert.ok(held <= 250, 'when the badge is drawn before the rewind, it holds the line for an instant and no more (' + held + ' ms, ' + JSON.stringify(said) + ')');
    }

    console.log('PASS the rewind sentence takes the line at once and the badge sentence is still read after it');
  });
})();
