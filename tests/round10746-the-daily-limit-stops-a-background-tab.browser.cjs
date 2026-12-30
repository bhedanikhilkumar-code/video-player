// Round 10746 (w12): the daily limit that does nothing while the tab is in the background.
//
// The setting says "Pauses and asks when today's watching crosses this." The check that does it opens with
// `if (!prefs.dailyLimit || dlimCard || document.hidden) return;` - and nothing in this app pauses playback when the tab
// goes hidden (round 7765 only saves the resume point), so a video keeps playing in a background tab while the limit is
// never enforced. Someone who set 30 minutes and then switched tabs watches the whole hour: the card waits until they
// come back, which is after the watching the limit was meant to stop. The card cannot be read in a hidden tab, but the
// pause can still happen - and does here - with the card waiting for the moment the tab is visible again.
//
// The visible case is measured first, in the same guard: without it a hidden tab that keeps playing would read the same
// as a limit that never works at all.
const assert = require('node:assert/strict');
const path = require('node:path');
const harness = require('./round538-harness.cjs');
const fake = require('./fake-player-iframe.cjs');
process.chdir(path.join(__dirname, '..'));

const DAY = (() => { const d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); })();

(async () => {
  await harness(async ({ p }) => {
    await fake.install(p);

    // a 30-minute limit that today has already used up, so the very first tick is over the line
    async function fresh() {
      await p.evaluate((day) => {
        localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', dailyLimit: 30 }));
        localStorage.setItem('vp-stats.v1', JSON.stringify({ total: 1800, plays: 0, videos: {}, days: { [day]: 1800 } }));
        Object.defineProperty(Document.prototype, 'hidden', { get: () => false, configurable: true });
      }, DAY);
      await p.reload({ waitUntil: 'domcontentloaded' });
      await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 60000 });
      await p.waitForTimeout(600);
      await p.evaluate(() => {
        const inp = document.querySelector('#url, #linkInput, input[type="url"]');
        if (!inp) throw new Error('no link input on the page');
        inp.value = 'https://www.youtube.com/watch?v=dQw4w9WgXcQ';
        inp.dispatchEvent(new Event('input', { bubbles: true }));
      });
      await p.locator('#loadBtn, #load, button:has-text("Load video")').first().click();
      await p.waitForFunction(() => window.__vpIsPlaying && window.__vpIsPlaying(), null, { timeout: 20000 });
    }
    const state = () => p.evaluate(() => ({
      playing: !!(window.__vpIsPlaying && window.__vpIsPlaying()),
      card: !!document.querySelector('#vpLimit')
    }));

    // the tab in front: the limit pauses the video and puts the card up
    await fresh();
    await p.waitForTimeout(12000);
    const shown = await state();
    assert.equal(shown.playing, false, 'with the tab in front the limit pauses the video - it was still playing');
    assert.equal(shown.card, true, 'with the tab in front the limit puts its card up');

    // the same limit, watched the way a person watches it: start the video, then switch to another tab
    await fresh();
    await p.evaluate(() => {
      Object.defineProperty(Document.prototype, 'hidden', { get: () => true, configurable: true });
      document.dispatchEvent(new Event('visibilitychange'));
    });
    await p.waitForTimeout(12000);
    const back = await state();

    // and back to a visible tab
    await p.evaluate(() => {
      Object.defineProperty(Document.prototype, 'hidden', { get: () => false, configurable: true });
      document.dispatchEvent(new Event('visibilitychange'));
    });
    let card = false;
    for (let i = 0; i < 16 && !card; i++) { await p.waitForTimeout(500); card = await p.evaluate(() => !!document.querySelector('#vpLimit')); }

    assert.equal(back.playing, false,
      'the daily limit stops the playback even in a background tab, where the card cannot be read; it was still playing');
    assert.equal(back.card, false, 'the card is not raised into a tab nobody is looking at');
    assert.equal(card, true, 'the card is there when the tab comes back, so the pause is explained');

    console.log('PASS: the daily limit pauses a background tab at the limit and shows the card when the tab returns.');
  });
})().catch((e) => { console.error(e && e.stack || e); process.exitCode = 1; });
