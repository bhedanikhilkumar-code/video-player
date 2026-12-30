// GUARD-BUDGET: 60 s - measured against a 5 s default; it dispatches the platform's own fullscreenchange signal twice and
// waits on the chip's text.
// Run: node tests/round13331-the-fullscreen-chip-follows-the-state.browser.cjs
// Round 13331 (lane 13): the fullscreen chip's label never changed. It reads "Full screen" from the document and nothing in
// the bundle wrote it again, so a person already in fullscreen was offered "Full screen" as if they were not. The label now
// follows the state the platform reports.
//
// The guard drives the signal the browser actually sends: fullscreenElement set or cleared, then a fullscreenchange event.
// It does not need to enter fullscreen, which a synthetic click cannot do - requestFullscreen refuses one - and it does not
// stub a path the app does not use, because fullscreenchange is the only way that state reaches a page.
const assert = require('node:assert/strict');

require('./round538-harness.cjs')(async ({ p, boot }) => {
  await boot();

  const chip = () => p.evaluate(() => { const b = document.getElementById('fsBtn'); return b ? (b.textContent || '').trim() : null; });
  const setState = (on) => p.evaluate((want) => {
    const fakeEl = document.getElementById('frameBox') || document.body;
    Object.defineProperty(document, 'fullscreenElement', { configurable: true, get: () => (want ? fakeEl : null) });
    Object.defineProperty(document, 'webkitFullscreenElement', { configurable: true, get: () => (want ? fakeEl : null) });
    document.dispatchEvent(new Event('fullscreenchange'));
  }, on);

  assert.equal((await chip() || '').includes('Exit'), false, 'premise: the chip offers fullscreen before the page is fullscreen, saw ' + JSON.stringify(await chip()));

  await setState(true);
  try {
    await p.waitForFunction(() => {
      const b = document.getElementById('fsBtn');
      return !!b && /Exit full screen/i.test(b.textContent || '');
    }, null, { timeout: 20000 });
  } catch (e) {
    assert.ok(/Exit full screen/i.test(await chip() || ''), 'the chip says how to leave fullscreen while the page is fullscreen, saw ' + JSON.stringify(await chip()));
  }

  await setState(false);
  try {
    await p.waitForFunction(() => {
      const b = document.getElementById('fsBtn');
      return !!b && /Full screen/i.test(b.textContent || '') && !/Exit/i.test(b.textContent || '');
    }, null, { timeout: 20000 });
  } catch (e) {
    assert.ok(!/Exit/i.test(await chip() || ''), 'the chip offers fullscreen again once the page has left it, saw ' + JSON.stringify(await chip()));
  }

  console.log('PASS 13331: the fullscreen chip says how to leave fullscreen while the page is fullscreen, and offers it again after');
  process.exit(0);
}).catch((e) => { console.error('FAIL 13331: ' + e.message); process.exit(1); });
