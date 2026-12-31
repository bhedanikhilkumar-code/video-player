// Run with: node tests/round11801-the-stall-watch-reloads-before-it-says-so.browser.cjs
//
// Round 11801 (lane 11, from main). The stall watch's first reload was recorded and announced BEFORE it was attempted:
//
//   didFor295 = curId; bufSince295 = 0;
//   toast(T("Buffering for a long time - reloading the video once..."));
//   loadVideo(...);
//
// loadVideo returns untouched while playback is covered - `if (playbackCovered345()) return;` is its first line, and that is
// true whenever the video lock (#vpLock288) or the privacy cover (#privOv269) is open. So a stall that happened to be timed
// while a cover was up spent the video's one reload on nothing: the note said the video was being reloaded, the watch marked
// the video as handled, and the buffering clock it acted on was cleared - the spinner kept turning with the watch gone quiet,
// which is the exact failure the watch exists to prevent. The drop path below it was given this shape in round 8561 (attempt
// first, record only what left); the reload path never was, and "an iframe exists" was the test there, which is also true of
// the frame the reload did not replace.
//
// This guard drives it: a stall under the lock records nothing and claims nothing, and once the lock closes the watch still
// has its reload and takes it, once, at the same position.
const assert = require('node:assert/strict');
const path = require('node:path');
const harness = require('./round538-harness.cjs');
const fake = require('./fake-player-iframe.cjs');
process.chdir(path.join(__dirname, '..'));

const stall = (p) => p.evaluate(() => window.__vpStall295());
const toasts = (p) => p.evaluate(() => [...document.querySelectorAll('#vpToast')].map((t) => (t.textContent || '').trim()));
const ytFrames = (p) => p.frames().map((f) => f.url()).filter((u) => /youtube/.test(u));

(async () => {
  await harness(async ({ p }) => {
    // The page is already booted, so the clock is skewed on the live Date object rather than through addInitScript.
    await p.evaluate(() => { const real = Date.now.bind(Date); window.__skew = 0; Date.now = () => real() + window.__skew; });
    /* Stale pin (downloader): the notes were read by sampling #vpToast's text, and this guard samples seven seconds after
       the note goes up. A note lives 2200 ms by default, so the read found an empty list and called a working note missing.
       Every note that appears is recorded as it appears now, and the assertion reads the record. */
    await p.evaluate(() => {
      window.__notes11801 = [];
      const el = document.getElementById('vpToast');
      if (el) new MutationObserver(() => {
        const t = (el.textContent || '').replace(/\s+/g, ' ').trim();
        if (t && window.__notes11801[window.__notes11801.length - 1] !== t) window.__notes11801.push(t);
      }).observe(el, { childList: true, characterData: true, subtree: true });
    });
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

    // Past five seconds, so a reload that does happen carries the position with it.
    await p.waitForTimeout(6000);

    // The cover the app itself puts up: the same id and the open attribute its own lock dialog carries.
    await p.evaluate(() => {
      const d = document.createElement('dialog');
      d.id = 'vpLock288';
      d.setAttribute('open', '');
      document.body.appendChild(d);
    });
    assert.equal(await p.evaluate(() => !!document.querySelector('#vpLock288[open]')), true, 'the video lock is open');

    await fake.buffering(p, true);
    await p.waitForTimeout(600);
    const armed = await stall(p);
    assert.ok(armed.bufferingSince > 0, 'the stall is being timed under the lock: ' + JSON.stringify(armed));
    const framesBefore = (await ytFrames(p)).length;

    await step(21000);
    await p.waitForTimeout(7000);

    const covered = await stall(p);
    const coveredToasts = await toasts(p);
    assert.equal(covered.didFor, null,
      'a reload that never left is not recorded as the video\'s one reload: ' + JSON.stringify(covered));
    assert.ok(covered.bufferingSince > 0,
      'and the buffering clock it acted on is kept, so the next tick can try again: ' + JSON.stringify(covered));
    assert.ok(!coveredToasts.some((t) => /Buffering for a long time/.test(t)),
      'and nothing claims a reload that did not happen: ' + JSON.stringify(coveredToasts));
    assert.equal((await ytFrames(p)).length, framesBefore,
      'and no frame was replaced: ' + JSON.stringify(await ytFrames(p)));

    // The cover closes. The watch still has its one reload, and now it can take it.
    await p.evaluate(() => { const d = document.querySelector('#vpLock288'); if (d) d.remove(); });
    await fake.buffering(p, true);
    await p.waitForTimeout(600);
    await step(21000);
    await p.waitForTimeout(7000);

    const after = await stall(p);
    const afterToasts = await p.evaluate(() => window.__notes11801 || []);
    assert.equal(after.didFor, 'dQw4w9WgXcQ',
      'the reload the covered stall did not spend is taken once the cover is gone: ' + JSON.stringify(after));
    assert.ok(afterToasts.some((t) => /Buffering for a long time/.test(t)),
      'and the note goes up with the reload that left: ' + JSON.stringify(afterToasts));
    const reloaded = await ytFrames(p);
    assert.ok(reloaded.some((u) => /[?&]start=\d+/.test(u)),
      'and the reload keeps the position: ' + JSON.stringify(reloaded));

    console.log('round11801: the stall watch attempts its reload before it records or announces it, and keeps it when it cannot act');
  });
})().catch((e) => { console.error('FAIL ' + String(e.message || e).split('\n')[0]); process.exit(1); });
