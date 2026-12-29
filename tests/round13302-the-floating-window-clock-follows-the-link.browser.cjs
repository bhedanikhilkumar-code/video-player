// GUARD-BUDGET: 90 s - measured against a 5 s default; it plays a real file, opens the floating window, then opens a link
// over it and waits on the window's own clock by state.
// Run: node tests/round13302-the-floating-window-clock-follows-the-link.browser.cjs
// Round 13302 (lane 13): the floating window decided which player it was showing with `lpVideo.currentSrc` alone, so once a
// file had played the window kept reading the file's clock - its 0:30 duration and its paused position - while a 60-second
// link was the one in the frame. The app already keeps the fact that answers this: localMode() asks !__vpIsPlaying(), and
// the window never asked. Measured before the fix: __vpSourceLocal12980 true -> false and __vpIsPlaying() false -> true when
// the link opens, while the file stays attached and paused at its last position.
//
// This guard asserts the clock and the scrubber only. What the window calls the video comes from the card, which is its own
// round: a guard that asserted the title here would be asserting another round's fix.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const fake = require('./fake-player-iframe.cjs');

require('./round538-harness.cjs')(async ({ p, boot }) => {
  await fake.install(p);
  await boot();

  const clock = () => p.evaluate(() => {
    const w = documentPictureInPicture.window;
    if (!w) return null;
    const tm = w.document.querySelector('.tm'), sk = w.document.querySelector('.seek');
    return { time: tm ? (tm.textContent || '').trim() : null, max: sk ? Number(sk.max) : null };
  });
  const openWindow = async (where) => {
    await p.bringToFront();
    await p.locator('#pipFloatBtn286').click({ force: true });
    try {
      await p.waitForFunction(() => { try { return !!documentPictureInPicture.window; } catch (e) { return false; } }, null, { timeout: 20000 });
    } catch (e) {
      const seen = await p.evaluate(() => { try { return documentPictureInPicture.window ? 'open' : 'none'; } catch (err) { return 'err: ' + err.message; } });
      assert.fail('premise: the float chip opens a window (' + where + '), saw ' + seen);
    }
  };

  // A 30-second file plays, so the file's clock and the link's clock cannot be confused.
  const vid = fs.readFileSync('./tests/round9218-thirty-seconds.mp4');
  await p.locator('#lpFile').setInputFiles({ name: 'Holiday clip.mp4', mimeType: 'video/mp4', buffer: vid });
  await p.waitForFunction(() => window.lpVideo && lpVideo.readyState >= 2, null, { timeout: 60000 });
  await p.evaluate(() => lpVideo.play().catch(() => {}));
  await p.waitForTimeout(1200);
  await openWindow('local file');
  await p.waitForFunction(() => {
    const w = documentPictureInPicture.window;
    const sk = w && w.document.querySelector('.seek');
    return !!sk && Number(sk.max) > 29 && Number(sk.max) < 31;
  }, null, { timeout: 20000 }).catch(async () => {
    assert.fail('premise: the window shows the file it is floating, saw ' + JSON.stringify(await clock()));
  });

  // The link takes over: the window must read the link's clock, not the paused file's.
  await p.click('#plPasteBtn').catch(() => {});
  await p.evaluate(() => {
    const box = document.getElementById('plPasteBox');
    box.value = 'https://www.youtube.com/watch?v=dQw4w9WgXcQ';
    box.dispatchEvent(new Event('input', { bubbles: true }));
    document.getElementById('plPasteAdd').click();
  });
  await p.waitForFunction(() => document.querySelectorAll('#queueList > li').length >= 1, null, { timeout: 20000 });
  await p.locator('#queueList > li').first().locator('.lib-open').click({ timeout: 20000 });
  await p.waitForFunction((want) => {
    const m = navigator.mediaSession.metadata;
    return !!m && m.title === want;
  }, fake.OEMBED_TITLE, { timeout: 20000 });

  try {
    await p.waitForFunction(() => {
      const w = documentPictureInPicture.window;
      const sk = w && w.document.querySelector('.seek');
      return !!sk && Number(sk.max) > 59 && Number(sk.max) < 61;
    }, null, { timeout: 20000 });
  } catch (e) {
    assert.fail('the floating window clock follows the link that is playing, saw ' + JSON.stringify(await clock()));
    throw e;
  }
  await p.evaluate(() => { try { documentPictureInPicture.window.close(); } catch (e) {} });

  console.log('PASS 13302: the floating window clock follows the link that is playing, not the file that played before it');
  process.exit(0);
}).catch((e) => { console.error('FAIL 13302: ' + e.message); process.exit(1); });
