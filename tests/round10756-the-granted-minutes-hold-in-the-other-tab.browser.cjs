// Round 10756 (w12): the extra time you granted was only in the tab you granted it in.
//
// "+15 min more" on the daily-limit card saves the grant for the day (vp-dlim-grant.v1) and the tab that granted it keeps
// it in memory. A second tab loaded its own copy at boot and never looks again, so it still believes the limit is the one
// you set - and it interrupts you at the same minute the card just excused. The grant is a fact about the day, shared by
// the tabs, and the tab that did not grant it is the one that most needs to know.
const assert = require('node:assert/strict');
const path = require('node:path');
const harness = require('./round538-harness.cjs');
const fake = require('./fake-player-iframe.cjs');
process.chdir(path.join(__dirname, '..'));
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const DAY = (() => { const d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); })();

(async () => {
  await harness(async ({ p }) => {
    const ctx = p.context();
    const origin = new URL(p.url()).origin;
    await fake.install(p);
    await p.evaluate((day) => {
      localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', dailyLimit: 30 }));
      localStorage.setItem('vp-stats.v1', JSON.stringify({ total: 1800, plays: 0, videos: {}, days: { [day]: 1800 } }));
      localStorage.removeItem('vp-dlim-grant.v1');
    }, DAY);
    await p.reload({ waitUntil: 'domcontentloaded' });
    await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 60000 });
    await p.waitForTimeout(500);


    // tab one plays, which is what the limit watches for; the card is up and fifteen more minutes are granted
    await p.evaluate(() => {
      const i = document.querySelector('#url, #linkInput, input[type="url"]');
      i.value = 'https://www.youtube.com/watch?v=dQw4w9WgXcQ';
      i.dispatchEvent(new Event('input', { bubbles: true }));
    });
    await p.locator('#loadBtn, #load, button:has-text("Load video")').first().click();
    await p.waitForFunction(() => window.__vpIsPlaying && window.__vpIsPlaying(), null, { timeout: 45000 });
    await p.waitForFunction(() => !!document.querySelector('#vpLimit'), null, { timeout: 30000 });

    // tab two, opened before the grant was made, now watches
    const p2 = await ctx.newPage();
    await fake.install(p2);
    await p2.goto(origin + '/', { waitUntil: 'domcontentloaded' });
    await p2.waitForFunction(() => window.__vpMainOk325, null, { timeout: 60000 });
    await p2.waitForTimeout(400);

    // the grant is made after the second tab exists, which is the whole point
    await p.evaluate(() => { const b = document.querySelector('#vpLimit [data-a="more"]'); if (b) b.click(); });
    await p.waitForTimeout(600);
    const granted = await p.evaluate(() => localStorage.getItem('vp-dlim-grant.v1'));
    assert.ok(granted && granted.includes('900'), 'the grant is saved for the day: ' + JSON.stringify(granted));

    await p2.evaluate(() => {
      const i = document.querySelector('#url, #linkInput, input[type="url"]');
      i.value = 'https://www.youtube.com/watch?v=dQw4w9WgXcQ';
      i.dispatchEvent(new Event('input', { bubbles: true }));
    });
    await p2.locator('#loadBtn, #load, button:has-text("Load video")').first().click();
    await p2.waitForFunction(() => window.__vpIsPlaying && window.__vpIsPlaying(), null, { timeout: 45000 });

    // the tick is ten seconds; watch two of them, and whether the card ever comes up in that window
    let cardSeen = false, stopped = false;
    for (let i = 0; i < 24; i++) {
      await sleep(500);
      const s2 = await p2.evaluate(() => ({ playing: !!(window.__vpIsPlaying && window.__vpIsPlaying()), card: !!document.querySelector('#vpLimit') }));
      if (s2.card) cardSeen = true;
      if (!s2.playing) stopped = true;
    }
    assert.equal(cardSeen, false, 'the tab that did not grant the time does not raise the card again');
    assert.equal(stopped, false, 'and it does not stop the video the grant was for');

    console.log('PASS: the fifteen minutes granted in one tab hold in the other one too.');
  });
})().catch((e) => { console.error(e && e.stack || e); process.exitCode = 1; });
