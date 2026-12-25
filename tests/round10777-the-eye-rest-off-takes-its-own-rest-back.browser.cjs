// Round 10777 (w12, timers lane): the eye rest's own Off did not take the rest back.
//
// The eye-rest card offers Off / 20 / 30 / 45 minutes, and Off is the person saying "no rests". Its handler says "Eye
// rest is off." and resets the counter, but it says nothing to a rest that is already running: the overlay stays up for
// the rest of its twenty seconds, the video stays paused for it, and at zero the app says "Eyes rested - carrying on."
// The setting is the switch that owns the rest, and the rest outlived it.
//
// Measured on the tip: with Eye rest set to 20 minutes and a video playing, twenty minutes of the app's own tick opens
// the overlay and pauses playback; tapping Off says "Eye rest is off." and the overlay is still open with the video
// still paused. After the change the same tap closes the overlay, gives playback back, and a further twenty minutes of
// watching opens nothing.
// Run: NODE_PATH=/tmp/vp-test-tools/node_modules node tests/round10777-the-eye-rest-off-takes-its-own-rest-back.browser.cjs
const assert = require('node:assert/strict');
const path = require('node:path');
const harness = require('./round538-harness.cjs');
const fake = require('./fake-player-iframe.cjs');
process.chdir(path.join(__dirname, '..'));

(async () => {
  await harness(async ({ p }) => {
    await fake.install(p);
    await p.evaluate(() => localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', eyeRest: 20 })));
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

    const tick = async (n) => {
      await p.evaluate((count) => { for (let i = 0; i < count; i++) window.__vpEyeTick268(); }, n);
      // the pause is a command to the player's frame, so the state it leaves is read after it has landed
      await p.waitForTimeout(500);
      return p.evaluate(() => {
        const o = document.getElementById('eyeOverlay268');
        return { open: !!(o && !o.hidden), playing: !!(window.__vpIsPlaying && window.__vpIsPlaying()) };
      });
    };

    // twenty minutes of watching opens the rest, and the rest holds the video paused - that is the promise
    const resting = await tick(1200);
    assert.equal(resting.open, true, 'twenty minutes of watching opens the eye rest');
    assert.equal(resting.playing, false, 'and the rest pauses the video for its twenty seconds');

    // the person switches the rest off while it is running
    await p.evaluate(() => { const b = document.querySelector('#eyeRow268 button[data-value="0"]'); if (!b) throw new Error('no Off chip in the eye rest row'); b.click(); });
    await p.waitForTimeout(300);

    // the toast line is shared and a first play can still be speaking its badge, so the sentence is waited for
    const heard = async (re, ms) => {
      for (let i = 0; i < ms / 250; i++) {
        const t = await p.evaluate(() => (document.getElementById('vpToast') || {}).textContent || '');
        if (re.test(t)) return true;
        await p.waitForTimeout(250);
      }
      return false;
    };
    const saidOff = await heard(/Eye rest is off\./, 12000);
    const after = await p.evaluate(() => {
      const o = document.getElementById('eyeOverlay268');
      const t = document.getElementById('vpToast');
      return { open: !!(o && !o.hidden), playing: !!(window.__vpIsPlaying && window.__vpIsPlaying()),
        said: t ? (t.textContent || '').replace(/\s+/g, ' ').trim() : '',
        stored: (function () { try { return JSON.parse(localStorage.getItem('vp-prefs.v1') || '{}').eyeRest; } catch (e) { return null; } })() };
    });
    assert.equal(after.stored, 0, 'the chip stores the setting off (' + JSON.stringify(after.stored) + ')');
    assert.equal(saidOff, true, 'and says so (' + JSON.stringify(after.said) + ')');
    assert.equal(after.open, false, 'switching the rest off takes the rest down with it (' + JSON.stringify(after.open) + ')');
    assert.equal(after.playing, true, 'and gives the video back (' + JSON.stringify(after.playing) + ')');

    // and the setting holds: another twenty minutes of watching opens nothing
    const later = await tick(1200);
    assert.equal(later.open, false, 'with the rest off, twenty more minutes of watching opens nothing');
    assert.equal(later.playing, true, 'and the video is still playing');

    console.log('PASS the eye rest switch takes its own rest back and gives the video back');
  });
})().catch((e) => { console.error('FAIL ' + (e && e.message || e)); process.exit(1); });
