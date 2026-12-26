/* Round 14198 (w12): the card says the pad is for a linked video.
 *
 * The pad drives a linked video only: with one of the person's own files loaded, a tap on it answers "The pad works with a
 * linked video. Your own file uses the player's own controls." Measured on the base, with one of the tree's own clips loaded:
 * that is exactly what it says, and it is the first time the person hears it. Nothing on the card said it before the tap,
 * while the card's own promises ("Double-tap -10s", "swipe up or down: volume") read as unconditional.
 *
 * The card now carries that same sentence as a hint, built from the same string the refusal uses, so the two cannot drift.
 * This guard drives both: the card's line, the refusal on a local file, and that the two read the same. */
const assert = require('node:assert/strict');
const path = require('node:path');
const harness = require('./round538-harness.cjs');
const fake = require('./fake-player-iframe.cjs');
const fx = require('./vp-fixtures.cjs');
process.chdir(path.join(__dirname, '..'));

(async () => {
  await harness(async ({ p }) => {
    await fake.install(p);
    await p.evaluate(() => localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en' })));
    await p.reload({ waitUntil: 'domcontentloaded' });
    await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 60000 });
    await p.waitForTimeout(400);
    const reveal = () => p.evaluate(() => {
      document.querySelectorAll('details').forEach((d) => { d.open = true; });
      const c = document.getElementById('controls');
      if (c) { c.hidden = false; c.removeAttribute('hidden'); c.style.display = 'flex'; }
    });
    const pointer = (type, x, y) => p.evaluate(([type, x, y]) => {
      document.getElementById('gesturePad').dispatchEvent(new PointerEvent(type, { bubbles: true, cancelable: true, clientX: x, clientY: y, pointerId: 1, pointerType: 'touch', isPrimary: true }));
    }, [type, x, y]);
    const cardLine = () => p.evaluate(() => {
      const p = document.getElementById('gpOwnFileHint');
      return p ? (p.textContent || '').replace(/\s+/g, ' ').trim() : null;
    });
    const padMsg = () => p.evaluate(() => ((document.getElementById('gpMsg') || {}).textContent || '').replace(/\s+/g, ' ').trim());
    const tapPad = async () => {
      const b = await p.locator('#gesturePad').boundingBox();
      const x = b.x + b.width * 0.2, y = b.y + b.height / 2;
      await pointer('pointerdown', x, y); await pointer('pointerup', x, y);
      await p.waitForTimeout(120);
      await pointer('pointerdown', x, y); await pointer('pointerup', x, y);
      await p.waitForTimeout(450);
    };

    // 1: the card carries the line before anything is loaded
    await reveal();
    const early = await cardLine();
    assert.ok(early, 'the gesture card carries a line about the pad and a linked video');
    assert.match(early, /linked video/i, 'and the line names a linked video: ' + JSON.stringify(early));

    // 2: one of the person's own files loaded - the pad refuses, and says the same words as the card
    await p.setInputFiles('#lpFile', fx.clip('pad.mp4', 6));
    await p.waitForTimeout(1200);
    const own = await p.evaluate(() => { const v = document.getElementById('lpVideo'); return !!(v && v.src && !v.hidden && v.readyState > 0); });
    assert.equal(own, true, 'the local file is loaded in the player');
    await reveal();
    await p.locator('#ctl-gestures').scrollIntoViewIfNeeded();
    await p.waitForTimeout(300);
    await tapPad();
    const refused = await padMsg();
    assert.match(refused, /linked video/i, 'the pad refuses on a local file and says why: ' + JSON.stringify(refused));
    const line = await cardLine();
    assert.equal(refused, line, 'and the card says the same words, so the two cannot disagree: pad ' + JSON.stringify(refused) + ' card ' + JSON.stringify(line));

    // 3: a linked video, and the pad works - no refusal
    await p.evaluate(() => {
      const inp = document.querySelector('#url, #linkInput, input[type="url"]');
      inp.value = 'https://www.youtube.com/watch?v=dQw4w9WgXcQ';
      inp.dispatchEvent(new Event('input', { bubbles: true }));
    });
    await p.locator('#loadBtn, #load, button:has-text("Load video")').first().click();
    await p.waitForFunction(() => window.__vpIsPlaying && window.__vpIsPlaying(), null, { timeout: 20000 });
    await reveal();
    await p.locator('#ctl-gestures').scrollIntoViewIfNeeded();
    await p.waitForTimeout(300);
    await p.evaluate(() => { const m = document.getElementById('gpMsg'); if (m) m.textContent = ''; });
    await tapPad();
    const withLinked = await padMsg();
    assert.equal(/linked video/i.test(withLinked), false, 'with a linked video the pad acts instead of refusing: ' + JSON.stringify(withLinked));
    assert.match(withLinked, /Back 10 seconds|Forward 10 seconds/, 'and it reports the skip it made: ' + JSON.stringify(withLinked));

    // 4: the line is the same sentence in another language, not an English-only hint
    await p.evaluate(() => { const k = JSON.parse(localStorage.getItem('vp-prefs.v1') || '{}'); k.lang = 'hi'; localStorage.setItem('vp-prefs.v1', JSON.stringify(k)); });
    await p.reload({ waitUntil: 'domcontentloaded' });
    await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 60000 });
    await p.waitForTimeout(400);
    const hindi = await cardLine();
    assert.ok(hindi, 'the line survives a reload');
    assert.notEqual(hindi, line, 'and it is the Hindi sentence, not the English one: ' + JSON.stringify(hindi));
    assert.equal(/linked video/i.test(hindi), false, 'the English words are gone in Hindi');

    console.log('PASS the gesture card says the pad is for a linked video, the pad refuses on a local file in the same words, it acts on a linked video, and the line is translated');
  });
})();
