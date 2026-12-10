// Round 3380: the docked mini player keeps its buttons out of the home-indicator strip.
// When the file player docks itself into the corner, its two chips (back to player, close and
// pause) end up a few pixels from the bottom edge of the screen. On a phone with a home
// indicator that strip is the system's own swipe-up zone: the last stretch of each chip belongs
// to iOS, not to the app, so a thumb aimed at "close and pause" can be taken by the system
// instead. The dock now lifts by the device's safe-area inset, the same way the note, the sleep
// pill and the add-to-home-screen card already do.
// Headless Chrome reports every safe-area inset as 0, so the inset is injected through CDP and
// then read back from a probe element before anything is measured.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, c }) => {
  const cdp = await c.newCDPSession(p);
  const setInset = async (bottom) => {
    await cdp.send('Emulation.setSafeAreaInsetsOverride', { insets: { top: 0, left: 0, bottom, right: 0 } });
    await p.waitForTimeout(150);
    return p.evaluate(() => {
      const d = document.createElement('div');
      d.style.cssText = 'position:fixed;bottom:0;left:0;width:1px;height:env(safe-area-inset-bottom,0px)';
      document.body.appendChild(d);
      const h = d.getBoundingClientRect().height;
      d.remove();
      return h;
    });
  };
  const dock = async () => {
    await p.locator('#lpFile').setInputFiles(require('./round799-sqrt-fixture.cjs')());
    await p.waitForFunction(() => window.lpVideo && lpVideo.readyState >= 2);
    await p.evaluate(() => document.getElementById('lpEqPresets').scrollIntoView({ block: 'start', behavior: 'instant' }));
    await p.waitForFunction(() => document.getElementById('lpViewWrap').classList.contains('lpMini447'), null, { timeout: 4000 });
    await p.waitForTimeout(350);
  };
  const geometry = () => p.evaluate(() => {
    const w = document.getElementById('lpViewWrap');
    const r = n => { const q = n.getBoundingClientRect(); return { l: q.left, t: q.top, r: q.right, b: q.bottom, w: q.width, h: q.height }; };
    const back = document.getElementById('lpMiniBack447'), close = document.getElementById('lpMiniClose447');
    const hit = n => { const q = n.getBoundingClientRect(); const e = document.elementFromPoint(q.left + q.width / 2, q.top + q.height / 2); return e === n || n.contains(e) ? 'self' : (e ? (e.id || e.className || e.tagName) : null); };
    return { vh: innerHeight, wrap: r(w), back: back ? r(back) : null, close: close ? r(close) : null,
      backHit: back ? hit(back) : null, closeHit: close ? hit(close) : null };
  });
  for (const vp of [{ width: 320, height: 568 }, { width: 390, height: 844 }]) {
    await p.setViewportSize(vp);
    await p.waitForTimeout(250);
    // No notch: the dock keeps its plain 8px margin.
    const zero = await setInset(0);
    assert.equal(zero, 0, 'the safe-area probe reads 0 when no inset is set at ' + vp.width + 'px');
    await dock();
    const plain = await geometry();
    assert.ok(plain.wrap.b <= plain.vh - 7 && plain.wrap.b >= plain.vh - 9,
      'with no inset the docked mini player sits 8px off the bottom edge at ' + vp.width + 'px (' + JSON.stringify(plain) + ')');
    // Now a 34px home indicator.
    const inset = await setInset(34);
    assert.equal(inset, 34, 'the safe-area probe reads the injected 34px inset at ' + vp.width + 'px');
    await p.waitForTimeout(250);
    const g = await geometry();
    assert.ok(g.wrap.b <= g.vh - 34 + 0.5,
      'the docked mini player clears the 34px home indicator at ' + vp.width + 'px (' + JSON.stringify(g) + ')');
    for (const [name, box, hitName] of [['back to player', g.back, g.backHit], ['close and pause', g.close, g.closeHit]]) {
      assert.ok(box, 'the docked mini player has a ' + name + ' chip at ' + vp.width + 'px');
      assert.ok(box.b <= g.vh - 34 + 0.5,
        'the ' + name + ' chip stays out of the home-indicator strip at ' + vp.width + 'px (' + JSON.stringify(box) + ')');
      assert.equal(hitName, 'self', 'the ' + name + ' chip takes a touch at its own centre at ' + vp.width + 'px (' + JSON.stringify(g) + ')');
    }
    // The chip still does its job with the inset in place.
    const q = g.close;
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: (q.l + q.r) / 2, y: (q.t + q.b) / 2 }] });
    await p.waitForTimeout(70);
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    await p.waitForTimeout(600);
    const after = await p.evaluate(() => ({ docked: document.getElementById('lpViewWrap').classList.contains('lpMini447'), paused: lpVideo.paused }));
    assert.equal(after.docked, false, 'a real touch on close still undocks the mini player at ' + vp.width + 'px');
    assert.equal(after.paused, true, 'a real touch on close still pauses the file at ' + vp.width + 'px');
    await setInset(0);
    await p.goto('http://localhost:8538/', { waitUntil: 'domcontentloaded' });
    await p.waitForFunction(() => window.__vpMainOk325);
    // The first-run language sheet is a full-screen overlay; it is not what this test measures.
    await p.evaluate(() => { const o = document.getElementById('lp360'); if (o) o.remove(); });
    await p.waitForTimeout(250);
  }
  console.log('PASS the docked mini player lifts by the home-indicator inset at 320 and 390, its chips stay out of that strip and still take touches');
});
