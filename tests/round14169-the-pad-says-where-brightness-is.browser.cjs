/* Round 14169 (w12): the gesture pad's line and its spoken label name the left third as brightness.
 *
 * "Brightness swipe" is a switch in the Gesture pad card: with it on, a swipe up or down on the left third of the pad changes
 * the picture brightness and the rest of the pad still changes volume. Measured on the base with the switch ON: a swipe on
 * the left third took the picture from 100% to 115% (flash "☀️ 115%", line "Brightness 115%.") while the pad's own line still
 * read "Swipe up or down: volume" and its aria-label still said "Swipe up or down to change the volume". A third of the pad
 * did the opposite of what the visible line and the screen reader both said.
 *
 * Three states, each read off the real pad: the switch off (volume only, as before), the switch on (brightness named for the
 * left third, in the line and in the label), and the switch flipped while the page is open (both repaint at once, because a
 * sentence that only corrects itself after a reload is still wrong while the person is looking at it). */
const assert = require('node:assert/strict');
const path = require('node:path');
const harness = require('./round538-harness.cjs');
const fake = require('./fake-player-iframe.cjs');
process.chdir(path.join(__dirname, '..'));

(async () => {
  await harness(async ({ p }) => {
    await fake.install(p);
    await p.evaluate(() => localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en' })));
    await p.reload({ waitUntil: 'domcontentloaded' });
    await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 60000 });
    await p.waitForTimeout(400);

    // the pad only drives a linked video, and the card only shows when the controls are open
    await p.evaluate(() => {
      const inp = document.querySelector('#url, #linkInput, input[type="url"]');
      inp.value = 'https://www.youtube.com/watch?v=dQw4w9WgXcQ';
      inp.dispatchEvent(new Event('input', { bubbles: true }));
    });
    await p.locator('#loadBtn, #load, button:has-text("Load video")').first().click();
    await p.waitForFunction(() => window.__vpIsPlaying && window.__vpIsPlaying(), null, { timeout: 20000 });
    const reveal = () => p.evaluate(() => {
      document.querySelectorAll('details').forEach((d) => { d.open = true; });
      const c = document.getElementById('controls');
      if (c) { c.hidden = false; c.removeAttribute('hidden'); c.style.display = 'flex'; }
    });
    await reveal();
    await p.locator('#ctl-gestures').scrollIntoViewIfNeeded();
    await p.waitForTimeout(300);

    const read = () => p.evaluate(() => {
      const span = document.querySelector('#gesturePad .gp-vol'), pad = document.getElementById('gesturePad');
      let prefs = {}; try { prefs = JSON.parse(localStorage.getItem('vp-prefs.v1') || '{}'); } catch (e) {}
      return {
        line: (span.textContent || '').replace(/\s+/g, ' ').trim(),
        aria: pad.getAttribute('aria-label') || '',
        flash: (document.getElementById('gpFlash') || {}).textContent || '',
        volume: prefs.volume, bright: prefs.picBright, padBright: !!prefs.padBright
      };
    });
    const pointer = (type, x, y) => p.evaluate(([type, x, y]) => {
      document.getElementById('gesturePad').dispatchEvent(new PointerEvent(type, { bubbles: true, cancelable: true, clientX: x, clientY: y, pointerId: 1, pointerType: 'touch', isPrimary: true }));
    }, [type, x, y]);
    const swipeUp = async (frac) => {
      const b = await p.locator('#gesturePad').boundingBox();
      const x = b.x + b.width * frac, y = b.y + b.height / 2;
      await pointer('pointerdown', x, y);
      await pointer('pointermove', x, y - 60);
      await pointer('pointerup', x, y - 60);
      await p.waitForTimeout(450);
    };

    // 1: the switch off - the pad says volume, and volume is what the left third changes
    const off = await read();
    assert.equal(off.padBright, false, 'the brightness swipe starts off');
    assert.match(off.line, /Swipe up or down: volume/, 'with the switch off the pad says volume: ' + JSON.stringify(off.line));
    assert.equal(/bright/i.test(off.line), false, 'and says nothing about brightness: ' + JSON.stringify(off.line));
    assert.match(off.aria, /Swipe up or down to change the volume/, 'the label says volume too: ' + JSON.stringify(off.aria.slice(0, 120)));
    assert.equal(/bright/i.test(off.aria), false, 'and the label does not mention brightness either');
    await swipeUp(0.12);
    const offSwipe = await read();
    assert.notEqual(offSwipe.volume, off.volume, 'with the switch off a left-third swipe changes the volume: ' + JSON.stringify(offSwipe));
    assert.equal(offSwipe.bright, off.bright, 'and leaves the picture brightness alone');

    // 2: the switch on, flipped in place - both the line and the label name the left third
    await p.evaluate(() => {
      const row = document.getElementById('padBrightRow267');
      const on = [].slice.call(row.querySelectorAll('button, .chip')).filter((b) => /^On$/.test((b.textContent || '').trim()))[0];
      if (!on) throw new Error('no On chip in the brightness row');
      on.click();
    });
    await p.waitForTimeout(400);
    const on = await read();
    assert.equal(on.padBright, true, 'the switch is on');
    assert.match(on.line, /left third: brightness/i, 'with the switch on the pad names the left third as brightness: ' + JSON.stringify(on.line));
    assert.match(on.aria, /left third of the gesture pad to change picture brightness/i, 'and so does the label, without a reload: ' + JSON.stringify(on.aria.slice(0, 200)));
    assert.match(on.aria, /The rest of the pad still changes volume/, 'the label keeps the rest of the pad honest too');

    // 3: with the switch on, the left third really is brightness and the rest really is volume
    const before = await read();
    await swipeUp(0.12);
    const leftSwipe = await read();
    assert.notEqual(leftSwipe.bright, before.bright, 'a left-third swipe changes the picture brightness: ' + JSON.stringify(leftSwipe));
    assert.equal(leftSwipe.volume, before.volume, 'and does not touch the volume');
    await swipeUp(0.75);
    const rightSwipe = await read();
    assert.notEqual(rightSwipe.volume, leftSwipe.volume, 'a swipe on the rest of the pad still changes the volume: ' + JSON.stringify(rightSwipe));
    assert.equal(rightSwipe.bright, leftSwipe.bright, 'and leaves brightness alone');

    // 4: and the switch off again takes the words back, in place
    await p.evaluate(() => {
      const row = document.getElementById('padBrightRow267');
      const offb = [].slice.call(row.querySelectorAll('button, .chip')).filter((b) => /^Off$/.test((b.textContent || '').trim()))[0];
      if (!offb) throw new Error('no Off chip in the brightness row');
      offb.click();
    });
    await p.waitForTimeout(400);
    const backOff = await read();
    assert.equal(backOff.padBright, false, 'the switch is off again');
    assert.equal(/bright/i.test(backOff.line), false, 'and the pad stops naming brightness: ' + JSON.stringify(backOff.line));
    assert.equal(/bright/i.test(backOff.aria), false, 'and so does the label');

    console.log('PASS with the brightness swipe off the pad and its label say volume and the left third changes volume; with it on both name the left third as brightness, in place and without a reload, and the left third really changes brightness');
  });
})();
