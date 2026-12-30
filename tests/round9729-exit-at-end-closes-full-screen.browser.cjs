// Round 9729 (w2): Exit at end, measured where its claim lives - full screen.
//
// The setting says full screen closes by itself when the video finishes. The fake player reports that the video
// ended; the assertion is about what the app then does with the page, which is the app's own behaviour and the half
// the fake player cannot pretend (it does not play anything).
//
// Both directions: with the setting on, full screen is left when the player reports the end; with it off, full screen
// stays. Without the second one, a test could pass on a page that never entered full screen at all.
const assert = require('node:assert/strict');
const fake = require('./fake-player-iframe.cjs');

require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  const link = 'https://www.youtube.com/watch?v=dQw4w9WgXcQ';

  // Routes belong to the page, not the document, so one install covers every reload below.
  await fake.install(p);

  const fullscreen = () => p.evaluate(() => !!document.fullscreenElement);

  const start = async (fsExitEnd) => {
    await p.evaluate((on) => {
      const prefs = JSON.parse(localStorage.getItem('vp-prefs.v1') || '{}');
      prefs.fsExitEnd = on;
      prefs.loop = false;
      localStorage.setItem('vp-prefs.v1', JSON.stringify(prefs));
    }, fsExitEnd);
    await p.reload();
    await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 60000 });
    await p.evaluate((url) => {
      const i = document.getElementById('linkInput');
      i.value = url;
      i.dispatchEvent(new Event('input', { bubbles: true }));
      document.getElementById('loadBtn').click();
    }, link);
    await p.waitForTimeout(2500);
    await p.locator('#fsBtn').click({ timeout: 8000 });
    await p.waitForTimeout(900);
    assert.equal(await fullscreen(), true, 'the page is in full screen before the end');
  };

  const reportEnded = async () => {
    const f = fake.playerFrame(p);
    assert.ok(f, 'the fake player is loaded');
    await f.evaluate(() => { window.parent.postMessage(JSON.stringify({ event: 'onStateChange', info: 0 }), '*'); });
    await p.waitForTimeout(1200);
  };

  // on: the end leaves full screen
  await start(true);
  await reportEnded();
  assert.equal(await fullscreen(), false, 'with Exit at end on, full screen is left when the video ends');

  // off: the end leaves full screen alone
  await start(false);
  await reportEnded();
  assert.equal(await fullscreen(), true, 'with Exit at end off, full screen stays');

  assert.deepEqual(errors, []);
}).catch((e) => { console.error(e); process.exitCode = 1; });
