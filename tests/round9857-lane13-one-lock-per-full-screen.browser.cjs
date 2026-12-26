// Run with: node tests/round9857-lane13-one-lock-per-full-screen.browser.cjs
//
// Round 9857 (lane 13): one landscape request per entry into full screen, not two.
//
// Round 9854 moved the Auto-rotate rule onto the full-screen change so every route gets it, and left the link chip's
// own click handler in place beside it. Both fire on the same entry, so the link's Full screen chip asked
// screen.orientation.lock("landscape") twice for one full screen while the file's chip asked once. A duplicate request
// is not a visible defect, which is exactly why it is worth a guard: nothing a person sees would ever catch it.
//
// Both routes are measured, because the counterweight is what makes this a rule rather than a number: the link chip
// and the file chip must each ask exactly once, and re-entering must ask once more.
const assert = require('node:assert/strict');
const stub = require('./yt-stub9886.cjs');

require('./round538-harness.cjs')(async ({ p, c, boot, errors }) => {
  await p.addInitScript(() => {
    window.__locks = [];
    const mm = window.matchMedia.bind(window);
    window.matchMedia = (q) => (q === '(pointer: coarse)'
      ? { matches: true, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {} }
      : mm(q));
    try {
      Object.defineProperty(screen, 'orientation', {
        configurable: true,
        value: { lock: function (o) { window.__locks.push(o); return Promise.resolve(); }, unlock: function () {} },
      });
    } catch (e) {}
  });
  await boot();
  const locks = () => p.evaluate(() => window.__locks.slice());

  // the link's chip
  await stub.mount(p, c, 'dQw4w9WgXcQ');
  await p.waitForTimeout(3000);
  await p.locator('#fsBtn').click({ timeout: 8000 });
  await p.waitForTimeout(1200);
  assert.equal(await p.evaluate(() => document.fullscreenElement && document.fullscreenElement.id), 'frameBox', 'the link is in full screen');
  assert.deepEqual(await locks(), ['landscape'], 'the link chip asks for landscape once for one full screen (' + JSON.stringify(await locks()) + ')');
  await p.evaluate(() => document.exitFullscreen());
  await p.waitForTimeout(800);

  // the file's chip, twice, so the count is per entry and not a total
  await p.locator('#lpFile').setInputFiles(require('./round548-video-fixture.cjs')());
  await p.waitForFunction(() => window.lpVideo && lpVideo.readyState >= 2, null, { timeout: 60000 });
  await p.evaluate(() => lpVideo.play().catch(() => {}));
  await p.waitForTimeout(1200);
  await p.evaluate(() => document.getElementById('lpFullBtn').click());
  await p.waitForTimeout(1200);
  assert.deepEqual(await locks(), ['landscape', 'landscape'], 'the file chip adds exactly one (' + JSON.stringify(await locks()) + ')');
  await p.evaluate(() => document.exitFullscreen());
  await p.waitForTimeout(800);
  await p.evaluate(() => document.getElementById('lpFullBtn').click());
  await p.waitForTimeout(1200);
  assert.deepEqual(await locks(), ['landscape', 'landscape', 'landscape'], 'and re-entering adds one more (' + JSON.stringify(await locks()) + ')');

  assert.deepEqual(errors, []);
  console.log('PASS one landscape request per entry into full screen: the link chip, the file chip and a second entry ' +
    'each ask exactly once.');
}).catch((e) => { console.error(e); process.exitCode = 1; });
