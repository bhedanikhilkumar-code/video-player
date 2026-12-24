// Round 7636: a tap on the docked preview grows the player back to full.
// The preview is a YouTube iframe, and a tap inside a cross-origin frame never reaches this document - at
// 320px the iframe and #frameBox are the same rect, so every point in the preview resolved to IFRAME and the
// round-7557 double tap on #frameBox could not fire for a real finger. A transparent layer now covers the
// preview while the player is docked and hands the tap to the "Back to player" chip's own path. Car mode and
// the two dock-filling cards keep the iframe itself: there the dock is the video surface, not a preview.
// The fixture puts a stub iframe in the preview - no real origin - because that is what every real session has.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({p,c}) => {
  const cdp = await c.newCDPSession(p);
  const tap = async (x,y) => {
    await cdp.send('Input.dispatchTouchEvent', { type:'touchStart', touchPoints:[{x,y}] });
    await cdp.send('Input.dispatchTouchEvent', { type:'touchEnd', touchPoints:[] });
  };
  await p.setViewportSize({ width: 320, height: 568 });
  await cdp.send('Emulation.setTouchEmulationEnabled', { enabled:true, maxTouchPoints:5 });
  await p.reload();
  await p.waitForFunction(() => window.__vpMainOk325);
  // a stub iframe fills the preview, exactly where the YouTube one sits in real use
  await p.evaluate(() => {
    const fb = document.getElementById('frameBox');
    const f = document.createElement('iframe');
    f.id = 'stubIframe7636'; f.title = 'stub';
    f.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;border:0';
    f.srcdoc = '<body style="margin:0;background:#123">stub video</body>';
    fb.appendChild(f);
  });
  await p.evaluate(() => { window.__vpCarVideo432 = true; dispatchEvent(new Event('scroll')); });
  await p.waitForFunction(() => playerDock.classList.contains('is-mini'), null, { timeout: 8000 });
  await p.addStyleTag({ content: '#playerDock.is-mini{animation:none!important}' });
  await p.waitForTimeout(600);
  await p.evaluate(() => { window.__back7636 = 0; document.getElementById('miniBack').addEventListener('click', () => { window.__back7636++; }, true); });

  // the layer, not the iframe, is what a thumb meets in the middle of the preview
  const geom = await p.evaluate(() => {
    const fb = document.getElementById('frameBox'), r = fb.getBoundingClientRect();
    const x = Math.round(r.left + r.width / 2), y = Math.round(r.top + r.height / 2);
    const el = document.elementFromPoint(x, y);
    return { x, y, hit: el ? (el.id || el.tagName) : null,
      layer: (() => { const l = document.getElementById('miniTap7636'); if (!l) return null; const cs = getComputedStyle(l); return { display: cs.display, w: Math.round(l.getBoundingClientRect().width), h: Math.round(l.getBoundingClientRect().height) }; })() };
  });
  assert.ok(geom.layer, 'the preview carries a tap layer while docked');
  assert.equal(geom.layer.display !== 'none', true, 'the tap layer is shown while docked (' + JSON.stringify(geom.layer) + ')');
  assert.ok(geom.layer.w > 100 && geom.layer.h > 80, 'the tap layer covers the preview (' + geom.layer.w + 'x' + geom.layer.h + ')');
  assert.equal(geom.hit, 'miniTap7636', 'a point in the middle of the preview resolves to the tap layer, not the iframe (' + geom.hit + ')');

  // one real tap takes the grow path
  await tap(geom.x, geom.y);
  await p.waitForTimeout(700);
  assert.equal(await p.evaluate(() => window.__back7636), 1, 'a single tap on the docked preview grows the player back');

  // a tap on a chip is still the chip's, never the grow path
  await p.evaluate(() => { window.__play7636 = 0; document.getElementById('miniPlay').addEventListener('click', () => { window.__play7636++; }, true); });
  const play = await p.locator('#miniPlay').boundingBox();
  await tap(play.x + play.width / 2, play.y + play.height / 2);
  await p.waitForTimeout(600);
  assert.equal(await p.evaluate(() => window.__back7636), 1, 'a tap on a dock chip never takes the grow path');
  assert.ok((await p.evaluate(() => window.__play7636)) >= 1, 'and the chip still takes its own tap');

  // car mode is the video surface, not a preview: the layer must stand aside there
  const carHidden = await p.evaluate(() => {
    document.documentElement.classList.add('car-video432');
    const l = document.getElementById('miniTap7636');
    const shown = getComputedStyle(l).display !== 'none';
    document.documentElement.classList.remove('car-video432');
    return shown;
  });
  assert.equal(carHidden, false, 'car mode keeps the iframe itself - the layer is hidden there');
  console.log('PASS a tap on the docked preview grows the player back, a tap on a chip stays the chip, and car mode keeps its own video surface');
});
