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
      setInterval(() => {
        const t = document.getElementById('vpToast');
        const txt = t ? (t.textContent || '').replace(/\s+/g, ' ').trim() : '';
        const seen = window.__said.length ? window.__said[window.__said.length - 1].txt : null;
        if (txt && seen !== txt) window.__said.push({ txt: txt, ms: Date.now() - (window.__t0 || Date.now()) });
      }, 40);
    });

    const frame = () => fake.playerFrame(p);
    const state = (info) => frame().evaluate((n) => {
      try { window.parent.postMessage(JSON.stringify({ event: 'onStateChange', info: n }), '*'); } catch (e) {}
    }, info);

    await frame().evaluate(() => { window.__t = 100.75; });
    await p.waitForTimeout(500);
    await state(2);
    await p.clock.runFor(31000);
    await p.evaluate(() => { window.__said = []; window.__t0 = Date.now(); });
    await state(1);
    await p.waitForTimeout(7000);

    const said = await p.evaluate(() => window.__said.slice());
    const rew = said.findIndex((x) => /Went back 5 seconds after the break\./.test(x.txt));
    const badge = said.findIndex((x) => /Badge unlocked: First watch/.test(x.txt));
    assert.ok(rew >= 0, 'the rewind sentence is read (' + JSON.stringify(said) + ')');
    assert.ok(badge >= 0, 'and the badge sentence is read too, not swallowed by the swap (' + JSON.stringify(said) + ')');
    assert.ok(said[rew].ms < 1200, 'the rewind is on screen within a second of the resume, not four seconds later (' + said[rew].ms + ' ms)');
    const after = said.slice(rew).find((x) => /Badge unlocked: First watch/.test(x.txt));
    assert.ok(after, 'and the badge sentence is read after it (' + JSON.stringify(said) + ')');
    assert.ok(after.ms - said[rew].ms >= 2000, 'and the rewind keeps the line long enough to read before the badge takes it back (' + (after.ms - said[rew].ms) + ' ms)');

    console.log('PASS the rewind sentence takes the line at once and the badge sentence is still read after it');
  });
})();
