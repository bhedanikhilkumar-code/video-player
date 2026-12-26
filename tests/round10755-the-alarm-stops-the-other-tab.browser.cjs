// Round 10755 (w12): the alarm rang in the tab whose video was paused, while the other tab played over it.
//
// This app pauses the tab you leave when a video starts in another one (round 450's "One tab at a time"), so the tab an
// alarm is set in is very often not the tab you are watching. Measured before this round, two tabs of one browser, the
// alarm rung and snoozed in the first and the watching moved to the second: the ring count went to one in the first tab
// and stayed at zero in the second, and the second tab kept playing - an alarm drowned by the thing it was meant to
// interrupt.
//
// The ring itself reaches the other tabs now, on the channel the one-tab rule already uses, so the first ring and the
// snooze that calls the same function are covered by one hook. This guard drives the snooze, because that is the case a
// person meets: the ring came, they asked for ten more minutes, and then they moved to the other tab.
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
    await p.evaluate(() => localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', alarm290: { on: true, hh: 6, mm: 30, last: '2026-12-18', src: '', skip: '', days: [], vol: 0 } })));
    await p.reload({ waitUntil: 'domcontentloaded' });
    await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 60000 });
    await p.waitForTimeout(500);

    const p2 = await ctx.newPage();
    await fake.install(p2);
    await p2.goto(origin + '/', { waitUntil: 'domcontentloaded' });
    await p2.waitForFunction(() => window.__vpMainOk325, null, { timeout: 60000 });
    await p2.waitForTimeout(500);

    // tab one: the alarm rings and is snoozed, with the ten-minute wait captured so it can be arrived at
    await p.evaluate(() => {
      const orig = window.setTimeout;
      window.__snz = null;
      window.setTimeout = function (fn, ms) { if (ms === 600000) { window.__snz = fn; return 0; } return orig.apply(window, arguments); };
    });
    await p.evaluate(() => window.__vpAlarmJustRang311());
    await p.evaluate(() => document.getElementById('alarmSnoozeBtn311').click());
    await p.waitForTimeout(400);

    // the watching moves to tab two
    await p2.evaluate(() => {
      const i = document.querySelector('#url, #linkInput, input[type="url"]');
      i.value = 'https://www.youtube.com/watch?v=dQw4w9WgXcQ';
      i.dispatchEvent(new Event('input', { bubbles: true }));
    });
    await p2.locator('#loadBtn, #load, button:has-text("Load video")').first().click();
    await p2.waitForFunction(() => window.__vpIsPlaying && window.__vpIsPlaying(), null, { timeout: 20000 });
    await sleep(800);
    assert.equal(await p2.evaluate(() => window.__vpIsPlaying()), true, 'the second tab is the one playing');

    // the snooze fires in tab one
    await p.evaluate(() => { if (window.__snz) window.__snz(); });
    let stopped = false;
    for (let i = 0; i < 20 && !stopped; i++) { await sleep(400); stopped = !(await p2.evaluate(() => window.__vpIsPlaying())); }
    let said = '';
    for (let i = 0; i < 24; i++) {
      said = await p2.evaluate(() => ((document.querySelector('#vpToast') || {}).textContent || '').trim());
      if (/alarm is ringing in another tab/.test(said)) break;
      await sleep(500);
    }

    assert.equal(stopped, true, 'the ringing alarm stops the tab that is actually playing');
    assert.match(said, /alarm is ringing in another tab/, 'and that tab says why it stopped: ' + JSON.stringify(said));

    console.log('PASS: an alarm ringing in one tab stops the video playing in another, and says so there.');
  });
})().catch((e) => { console.error(e && e.stack || e); process.exitCode = 1; });
