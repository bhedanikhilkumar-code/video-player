// Own subtitles disappeared in full screen: the overlay was appended to
// .frame-wrap, but full screen promotes only #frameBox (its child), so entering
// full screen left the subtitle overlay behind. The overlay now lives inside
// the full-screen element.
const assert = require('node:assert/strict');
require('./round445-harness.cjs')(async ({ p }) => {
  const srt = Buffer.from('1\n00:00:00,000 --> 00:00:05,000\nHello fullscreen world\n');
  // The tick sets the overlay's current video, so the file can attach to it.
  await p.evaluate(() => window.__vpSubTick314(0, 100, 'dQw4w9WgXcQ'));
  await p.locator('#subFile314').setInputFiles({ name: 'film.srt', mimeType: 'application/x-subrip', buffer: srt });
  await p.waitForTimeout(400); // the loader reads the file asynchronously
  await p.evaluate(() => window.__vpSubTick314(1, 100, 'dQw4w9WgXcQ'));
  await p.waitForFunction(() => {
    const o = document.getElementById('subOv314');
    return o && !o.hidden && o.textContent.includes('Hello fullscreen world');
  });
  const ok = await p.evaluate(async () => {
    try { await document.getElementById('frameBox').requestFullscreen(); return true; }
    catch (e) { return false; }
  });
  assert.ok(ok, 'headless Chrome granted full screen');
  await p.waitForFunction(() => document.fullscreenElement && document.fullscreenElement.id === 'frameBox');
  const vis = await p.evaluate(() => {
    const o = document.getElementById('subOv314');
    return { inFs: document.fullscreenElement.contains(o), rendered: o.getClientRects().length > 0 };
  });
  assert.ok(vis.inFs, 'overlay sits inside the full-screen element');
  assert.ok(vis.rendered, 'overlay still renders in full screen');
  await p.evaluate(() => document.exitFullscreen());
  console.log('PASS own subtitles stay visible in full screen');
}).catch(e => { console.error(e); process.exitCode = 1; });
