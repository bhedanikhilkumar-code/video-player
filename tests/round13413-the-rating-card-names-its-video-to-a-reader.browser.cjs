// Round 13413 (w11): the after-finishing card names the video it rates on screen (13364), but its accessible name was still
// "Rate this video" - the same words for whatever is playing. Since the card can outlive its video (autoplay advances, or the
// person starts something else) that is the exact ambiguity the visible name was added to remove, and a screen reader never
// got the fix.
// Measured on the base (8c613e06): with the card up for "Fav A" the visible name reads "Fav A" and the dialog's aria-label
// reads "Rate this video".
// After: "Rate this video - Fav A", so the stars are announced inside a dialog that names the video they rate.
// The oEmbed request is stubbed out here so the card's name comes from the library row rather than the fake player's one title.
// GUARD-BUDGET: 90 s
const assert = require('node:assert/strict');
const path = require('node:path');
const harness = require('./round538-harness.cjs');
const fake = require('./fake-player-iframe.cjs');
process.chdir(path.join(__dirname, '..'));

(async () => {
  await harness(async ({ p, boot }) => {
    await boot();
    await p.waitForTimeout(1200);
    await p.evaluate(() => {
      localStorage.clear();
      localStorage.setItem('vp-library.v1', JSON.stringify({
        queue: [{ id: 'dQw4w9WgXcQ', title: 'Fav A' }],
        favs: [{ id: 'dQw4w9WgXcQ', title: 'Fav A' }], hist: [], later: [], qcur: 0,
      }));
      const pr = JSON.parse(localStorage.getItem('vp-prefs.v1') || '{}');
      pr.upnextSecs = 0; pr.autoCont = false;
      localStorage.setItem('vp-prefs.v1', JSON.stringify(pr));
    });
    await p.reload({ waitUntil: 'domcontentloaded' });
    await p.waitForTimeout(1400);
    await fake.install(p);
    // No oEmbed: the card must name the video from the row the person saved, which is what the app knows without the network.
    await p.route('**/oembed**', (r) => r.abort());
    await p.evaluate(() => {
      const inp = document.querySelector('#url, #linkInput, input[type="url"]');
      inp.value = 'https://www.youtube.com/watch?v=dQw4w9WgXcQ';
      inp.dispatchEvent(new Event('input', { bubbles: true }));
    });
    await p.locator('#loadBtn, #load, button:has-text("Load video")').first().click();
    await p.waitForFunction(() => [...document.querySelectorAll('iframe')].some((f) => /youtube/.test(f.src)), null, { timeout: 30000 });
    assert.ok(await fake.waitForCommand(p, 'setVolume', 15000), 'the app is talking to the player');

    const f = fake.playerFrame(p);
    await f.evaluate(() => { try { window.parent.postMessage(JSON.stringify({ event: 'onStateChange', info: 0 }), '*'); } catch (e) {} });
    await p.waitForTimeout(700);

    const card = await p.evaluate(() => {
      const c = document.querySelector('.rate-after281');
      if (!c) return null;
      return {
        name: (c.querySelector('.rate-after-v') || {}).textContent || '',
        label: c.getAttribute('aria-label') || '',
        stars: c.querySelectorAll('.rate-star').length,
      };
    });
    assert.ok(card, 'the card is up after the favourite ends');
    assert.equal(card.name, 'Fav A', 'the card names the video it rates: ' + JSON.stringify(card.name));
    assert.equal(card.stars, 5, 'and it offers its five stars');
    assert.equal(card.label, 'Rate this video - Fav A',
      'the dialog a screen reader announces names the video it rates, the same name the card shows. On the base it says only '
      + '"Rate this video", which is the same words for whatever is playing. It said: ' + JSON.stringify(card.label));
  });
  console.log('round13413: the rating card names its video to a screen reader too');
})().catch((e) => { console.error('round13413 FAIL: ' + (e && e.message)); process.exit(1); });
