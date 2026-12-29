// Round 9118: with the video up in car mode the volume slider is 32px tall on every screen shorter than 401px,
// because the rule that restores it to 44 sits inside @media (min-height:401px) and the with-video rule sets 32.
// Measured on main: 480x32 at 844x390 and 443x32 at 568x320, against 304x44 at 390x844 - a 32px-high target on
// the screen a driver uses, where the slider is the control a hand reaches for without looking.
// The slider now keeps the 44px floor the stage declares for it everywhere, and a press on it still moves the
// volume, so the taller box is a working control and not padding.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, c, origin }) => {
  const cdp = await c.newCDPSession(p);
  await cdp.send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 });

  const openCarWithVideo = async () => {
    await p.evaluate(() => document.getElementById('carBtn287').click());
    await p.waitForTimeout(600);
    await p.evaluate(() => {
      document.getElementById('vpCar287').classList.add('car-with-video432');
      document.documentElement.classList.add('car-video432');
      window.__vpCarVideo432 = true;
      dispatchEvent(new Event('scroll'));
    });
    await p.waitForTimeout(1100);
  };

  const dump = () => p.evaluate(() => {
    const ov = document.getElementById('vpCar287');
    const vol = ov.querySelector('.car-vol');
    const vr = vol.getBoundingClientRect();
    const controls = [];
    ov.querySelectorAll('button,input[type=range]').forEach((el) => {
      const b = el.getBoundingClientRect();
      if (!b.width || !b.height) return;
      controls.push({ id: el.id || el.className, w: Math.round(b.width), h: Math.round(b.height),
        onScreen: b.left >= -0.5 && b.right <= innerWidth + 0.5 && b.top >= -0.5 && b.bottom <= innerHeight + 0.5 });
    });
    return {
      vw: innerWidth, vh: innerHeight,
      volH: Math.round(vr.height), volW: Math.round(vr.width),
      volTop: Math.round(vr.top), volBottom: Math.round(vr.bottom),
      volLeft: Math.round(vr.left), volRight: Math.round(vr.right),
      controls,
      cut: controls.filter((x) => !x.onScreen).map((x) => x.id + ' ' + x.w + 'x' + x.h),
      vScroll: ov.scrollHeight - ov.clientHeight,
      hScroll: ov.scrollWidth - ov.clientWidth,
      mainVol: (document.getElementById('vol') || {}).value
    };
  });

  for (const [w, h] of [[844, 390], [568, 320], [390, 844], [320, 568]]) {
    const tag = w + 'x' + h;
    await p.setViewportSize({ width: w, height: h });
    await p.goto(origin + '/?cb=9118', { waitUntil: 'domcontentloaded' });
    await p.waitForFunction(() => window.__vpMainOk325);
    await p.waitForTimeout(500);
    await p.evaluate(() => { const mv = document.getElementById('vol'); if (mv) { mv.value = '50'; mv.dispatchEvent(new Event('input', { bubbles: true })); } });
    await openCarWithVideo();
    const d = await dump();
    assert.ok(d.volH > 0, tag + ': the car volume slider is on screen');
    assert.ok(d.volH >= 44, tag + ': the car volume slider clears the 44px floor (' + d.volW + 'x' + d.volH + ')');
    assert.deepEqual(d.cut, [], tag + ': every car-mode control is on screen (cut off: ' + d.cut.join(', ') + ')');
    assert.equal(d.vScroll, 0, tag + ': the stage needs no vertical scrolling (' + d.vScroll + 'px)');
    assert.equal(d.hScroll, 0, tag + ': the stage needs no sideways scrolling (' + d.hScroll + 'px)');
    // Round 8417 restatement: the slider's own right edge, not the document. documentElement.scrollWidth on this page is
    // always wider than the screen because #featNav is a horizontal scroller and body has overflow-x: clip, so it never
    // described the stage; the page-level claim belongs to round 8417 and is not repeated here.
    assert.ok(d.volLeft >= -0.5 && d.volRight <= d.vw, tag + ': the slider sits inside the screen (' + d.volLeft + '..' + d.volRight + ' of ' + d.vw + ')');

    // a press on the slider still moves the volume: the box a finger lands in is the control, not padding
    const before = await p.evaluate(() => (document.getElementById('vol') || {}).value);
    const x = Math.round(d.volLeft + (d.volRight - d.volLeft) * 0.8);
    const y = Math.round(d.volTop + (d.volBottom - d.volTop) / 2);
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] });
    await p.waitForTimeout(80);
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    await p.waitForTimeout(400);
    const after = await p.evaluate(() => (document.getElementById('vol') || {}).value);
    assert.notEqual(after, before, tag + ': a press on the slider moves the volume (was ' + before + ', now ' + after + ')');

    console.log(tag + ': slider ' + d.volW + 'x' + d.volH + ' at ' + d.volTop + '..' + d.volBottom + ', ' +
      d.controls.length + ' controls all on screen, stage scroll ' + d.vScroll + '/' + d.hScroll + ', volume ' + before + '->' + after);
    await p.evaluate(() => { const ov = document.getElementById('vpCar287'); if (ov) { const e = ov.querySelector('.car-exit'); if (e) e.click(); } });
    await p.waitForTimeout(400);
  }
  console.log('PASS the car volume slider keeps its 44px floor with the video up, and a press on it still moves the volume');
});
