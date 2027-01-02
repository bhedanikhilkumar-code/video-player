// Round 13404 (w11): the after-finishing card names the video it rates and then closes, and the confirmation that replaces
// it said only "Rating saved: N/5". Since 13364 the card can outlive its video by up to 20 s - autoplay advances, or the
// person starts something else - so by the time the tap lands they are watching a different video: the number is the only
// thing left on screen and it does not say which video got the rating.
// Measured on the base (16405fc2): with the card up over an advanced video, a tap writes the finished video's rating and the
// toast reads "Rating saved: 5/5" with no name anywhere. After: "Rating saved: 5/5 - <the name the card showed>".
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
        queue: [{ id: 'dQw4w9WgXcQ', title: 'Fav one' }, { id: 'aqz-KE-bpKQ', title: 'Next one' }],
        favs: [{ id: 'dQw4w9WgXcQ', title: 'Fav one' }], hist: [], later: [], qcur: 0,
      }));
      const pr = JSON.parse(localStorage.getItem('vp-prefs.v1') || '{}');
      pr.upnextSecs = 0; pr.autoCont = true;
      localStorage.setItem('vp-prefs.v1', JSON.stringify(pr));
    });
    await p.reload({ waitUntil: 'domcontentloaded' });
    await p.waitForTimeout(1400);
    await fake.install(p);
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
    // The app advances to the next video, which is the case the card now survives.
    await p.waitForFunction(() => [...document.querySelectorAll('iframe')].some((x) => /aqz-KE-bpKQ/.test(x.src)), null, { timeout: 10000 });
    await p.waitForTimeout(600);

    const name = await p.evaluate(() => {
      const n = document.querySelector('.rate-after281 .rate-after-v');
      return n ? n.textContent.trim() : '';
    });
    assert.ok(name, 'the card is up and names the video it rates: ' + JSON.stringify(name));

    const star = await p.$('.rate-after281 .rate-star:nth-of-type(5)');
    assert.ok(star, 'the card offers its five stars');
    await star.click();

    // The confirmation is queued behind whatever else fires with the tap (a badge note can take the screen first), so the
    // guard waits for the rating line rather than reading the toast once.
    let said = '';
    for (let i = 0; i < 25; i++) {
      said = await p.evaluate(() => (document.getElementById('vpToast') || {}).textContent || '');
      if (/Rating saved/.test(said)) break;
      await p.waitForTimeout(250);
    }
    assert.equal(said, 'Rating saved: 5/5 - ' + name,
      'the confirmation names the video the rating went to - on the base it says only "Rating saved: 5/5" while the video '
      + 'that got the rating is no longer on screen. It said: ' + JSON.stringify(said));

    const store = JSON.parse(await p.evaluate(() => localStorage.getItem('vp-rate.v1') || '{}'));
    assert.equal(store['dQw4w9WgXcQ'], 5, 'the rating went to the video the card named: ' + JSON.stringify(store));
    assert.equal(store['aqz-KE-bpKQ'], undefined, 'and not to the video now playing: ' + JSON.stringify(store));
  });
  console.log('round13404: the rating confirmation names the video it rated');
})().catch((e) => { console.error('round13404 FAIL: ' + (e && e.message)); process.exit(1); });
