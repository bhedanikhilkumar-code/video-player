// GUARD-BUDGET: 90 s - measured against a 5 s default; it builds a three-file queue and drives the app's own PiP chip and Next.
// Run: node tests/round13228-the-floating-window-comes-back-on-the-next-file.browser.cjs
// Round 13228 (lane 13): a person watching a local queue in the floating window presses Next - the next file plays in the page
// and the floating window is gone. Measured through the app's own chip and its own Next: pictureInPictureElement is true
// before the press and false from 600 ms after it, and it never comes back. The app already knows it was floating, so it can
// put the new file back in the window it was asked for.
//
// The guard enters through the app's chip, steps with the app's Next, and waits on the app's own title for the new file
// before it judges the window, so a slow step cannot be read as a lost window. A second case is the control: a step taken
// while nothing is floating must not start a floating window of its own.
const assert = require('node:assert/strict');

const fixture = require('./round548-video-fixture.cjs');

require('./round538-harness.cjs')(async ({ p, boot }) => {
  const base = fixture();
  const files = ['One.mp4', 'Two.mp4', 'Three.mp4'].map((name) => ({ name, mimeType: base.mimeType, buffer: base.buffer }));

  const floating = () => p.evaluate(() => !!document.pictureInPictureElement);
  const title = () => p.evaluate(() => { const m = navigator.mediaSession.metadata; return m ? m.title : null; });

  await boot();
  await p.locator('#lpFile').setInputFiles(files);
  await p.waitForFunction(() => window.lpVideo && lpVideo.readyState >= 2, null, { timeout: 60000 });
  await p.evaluate(() => lpVideo.play().catch(() => {}));
  await p.waitForFunction(() => {
    const m = navigator.mediaSession.metadata;
    return !!m && m.title === 'One';
  }, null, { timeout: 20000 });

  await p.evaluate(() => document.getElementById('lpPip').click());
  await p.waitForFunction(() => !!document.pictureInPictureElement, null, { timeout: 10000 })
    .catch(async () => {
      assert.equal(await floating(), true, 'premise: the app puts the playing file in the floating window');
    });

  await p.evaluate(() => document.getElementById('lpNext').click());
  await p.waitForFunction(() => {
    const m = navigator.mediaSession.metadata;
    return !!m && m.title === 'Two';
  }, null, { timeout: 20000 });
  await p.waitForFunction(() => !!document.pictureInPictureElement, null, { timeout: 10000 })
    .catch(async () => {
      assert.equal(await floating(), true, 'the floating window comes back on the next file');
    });

  // A close is a decision: the person shut the window, so the next step must not reopen it.
  await p.evaluate(() => document.exitPictureInPicture().catch(() => {}));
  await p.waitForFunction(() => !document.pictureInPictureElement, null, { timeout: 10000 });
  await p.evaluate(() => document.getElementById('lpNext').click());
  await p.waitForFunction(() => {
    const m = navigator.mediaSession.metadata;
    return !!m && m.title === 'Three';
  }, null, { timeout: 20000 });
  await p.waitForTimeout(800);
  assert.equal(await floating(), false, 'a step after the person closed the window does not reopen it');

  // The control: a step taken while nothing is floating must not open a window nobody asked for.
  const page = await p.context().newPage();
  try {
    await page.goto(p.url(), { waitUntil: 'domcontentloaded' });
    await page.waitForFunction(() => !!document.getElementById('lpFile'), null, { timeout: 30000 });
    await page.locator('#lpFile').setInputFiles(files);
    await page.waitForFunction(() => window.lpVideo && lpVideo.readyState >= 2, null, { timeout: 60000 });
    await page.evaluate(() => lpVideo.play().catch(() => {}));
    await page.waitForFunction(() => {
      const m = navigator.mediaSession.metadata;
      return !!m && m.title === 'One';
    }, null, { timeout: 20000 });
    assert.equal(await page.evaluate(() => !!document.pictureInPictureElement), false, 'premise: nothing is floating before this step');
    await page.evaluate(() => document.getElementById('lpNext').click());
    await page.waitForFunction(() => {
      const m = navigator.mediaSession.metadata;
      return !!m && m.title === 'Two';
    }, null, { timeout: 20000 });
    await page.waitForTimeout(800);
    assert.equal(await page.evaluate(() => !!document.pictureInPictureElement), false, 'a step taken while nothing is floating opens no window');
  } finally {
    await page.close().catch(() => {});
  }

  console.log('PASS 13228: the floating window comes back on the next file, and a step that was not floating opens none');
  process.exit(0);
}).catch((e) => { console.error('FAIL 13228: ' + e.message); process.exit(1); });
