// Round 10754 (w12): the sleep timer stopped one tab, and the video had moved to the other.
//
// This app pauses the tab you leave when a video starts in another one (round 450's "One tab at a time"), so the ordinary
// way to lose a sleep timer is not exotic: arm it here, open a second tab, watch there. The timer then finishes in a tab
// whose own player is already paused - it stops nothing - while the tab that is actually playing never hears about it and
// runs all night. Measured before this round: tab one's card said "Sleep timer finished. This session: 1 min", and tab
// two was still playing.
//
// The tabs are already linked by a BroadcastChannel for the one-tab rule, so the timer uses it. A sleep stop is not the
// one-tab rule and does not ask that switch: the timer promised to stop playback, wherever the playback went.
const assert = require('node:assert/strict');
const path = require('node:path');
const harness = require('./round538-harness.cjs');
const fake = require('./fake-player-iframe.cjs');
process.chdir(path.join(__dirname, '..'));
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

(async () => {
  await harness(async ({ p }) => {
    const ctx = p.context();
    const origin = new URL(p.url()).origin;
    await fake.install(p);
    await p.evaluate(() => localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en' })));
    await p.reload({ waitUntil: 'domcontentloaded' });
    await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 60000 });
    await p.waitForTimeout(500);

    const p2 = await ctx.newPage();
    await fake.install(p2);
    await p2.goto(origin + '/', { waitUntil: 'domcontentloaded' });
    await p2.waitForFunction(() => window.__vpMainOk325, null, { timeout: 60000 });
    await p2.waitForTimeout(500);

    const play = async (pg) => {
      await pg.evaluate(() => {
        const inp = document.querySelector('#url, #linkInput, input[type="url"]');
        inp.value = 'https://www.youtube.com/watch?v=dQw4w9WgXcQ';
        inp.dispatchEvent(new Event('input', { bubbles: true }));
      });
      await pg.locator('#loadBtn, #load, button:has-text("Load video")').first().click();
      await pg.waitForFunction(() => window.__vpIsPlaying && window.__vpIsPlaying(), null, { timeout: 20000 });
    };

    // the timer is armed in the first tab, then the watching moves to the second, which is what the app itself does
    await play(p);
    await p.locator('#ctl-sleep').evaluate((e) => { e.open = true; });
    await p.locator('#sleepMinutes').fill('5');
    await p.locator('#sleepStart').click();
    await p.waitForTimeout(400);
    await play(p2);
    await sleep(800);
    assert.equal(await p.evaluate(() => window.__vpIsPlaying()), false, 'the first tab is paused by the one-tab rule, as it should be');
    assert.equal(await p2.evaluate(() => window.__vpIsPlaying()), true, 'the second tab is the one playing');

    // the clock passes the timer, in the tab that holds it
    await p.evaluate(() => { const real = Date.now.bind(Date); Date.now = () => real() + 6 * 60000; });
    let stopped = false;
    for (let i = 0; i < 20 && !stopped; i++) { await sleep(500); stopped = !(await p2.evaluate(() => window.__vpIsPlaying())); }
    // the toast queue can hold a sentence behind another one, so it is waited for rather than read once
    let said = '';
    for (let i = 0; i < 24; i++) {
      said = await p2.evaluate(() => ((document.querySelector('#vpToast') || {}).textContent || '').trim());
      if (/sleep timer finished in another tab/.test(said)) break;
      await sleep(500);
    }

    assert.equal(stopped, true, 'the sleep timer stops the tab that is actually playing');
    assert.match(said, /sleep timer finished in another tab/, 'and that tab says why it stopped: ' + JSON.stringify(said));

    console.log('PASS: a sleep timer armed in one tab stops the video playing in another, and says so there.');
  });
})().catch((e) => { console.error(e && e.stack || e); process.exitCode = 1; });
