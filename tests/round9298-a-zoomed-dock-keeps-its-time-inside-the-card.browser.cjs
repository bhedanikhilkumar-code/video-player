// Round 9298 (worker 8): at 400% browser zoom the mini dock cut off its own time readout. Zoom halves the CSS viewport,
// so 1280x800 at 400% is a 320x200 viewport and 390x900 at 400% is 98x225 - both measured. The dock's content needed
// about 245px (frame 150 from round 3344's short-screen rule, title, one tools row, seek bar 44, time 32) while round
// 8747's cap held the card at 168 and 193, and the dock's own overflow:hidden cut what did not fit: miniTime box
// [17,242 64x32] under playerDock [8,24 82x193], 25px below the card's bottom edge, with the picture showing the black
// preview, a sliver of seek bar and no time at all. On a viewport that short the frame now takes only what is left
// after the controls, and the title row - 7px tall, a line of nothing - is hidden instead of crushed.
const assert = require('node:assert/strict');
require('./round445-harness.cjs')(async ({ p, c, boot }) => {
  const cdp = await c.newCDPSession(p);
  await cdp.send('Page.enable');
  // Round 10033 (worker 8): this guard claims a phone, so it runs in the phone's pointer state. A mouse-driven
  // harness reports (hover: hover) and (pointer: fine), which is not the device the claim is about; the numbers below
  // were read in both states and are identical (dock box, body padding, time pill and all 25 dock buttons), so this
  // states the state rather than changing the reading.
  await cdp.send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 });
  await c.route('**youtube-nocookie.com/embed/**', (route) => route.fulfill({ status: 200, contentType: 'text/html',
    body: '<script>var n=0,t=setInterval(function(){parent.postMessage(JSON.stringify({event:"onReady"}),"*");parent.postMessage(JSON.stringify({event:"infoDelivery",info:{currentTime:10,duration:100}}),"*");if(++n>=6)clearInterval(t);},300);</script>' }));
  const hitInStrip = (id) => p.evaluate(async (id) => {
    const e = document.getElementById(id), strip = document.getElementById('miniTools');
    if (!e || !strip) return { ok: false, w: 0, h: 0 };
    const sb0 = strip.getBoundingClientRect(), eb0 = e.getBoundingClientRect();
    strip.scrollTop += (eb0.top - sb0.top) - (sb0.height - eb0.height) / 2;
    await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
    const b = e.getBoundingClientRect(), sb = strip.getBoundingClientRect();
    const x = Math.round(b.left + b.width / 2), y = Math.round(b.top + b.height / 2);
    const top = document.elementFromPoint(x, y);
    return { ok: !!(top && (top === e || e.contains(top))), w: Math.round(b.width), h: Math.round(b.height),
      inStrip: b.top >= sb.top - 1 && b.bottom <= sb.bottom + 1 };
  }, id);
  // 320x200 is 1280x800 at 400%; 98x225 is 390x900 at 400%; 195x450 is 390x900 at 200%, which already held and stays
  for (const [w, h, label] of [[320, 200, '1280x800 at 400%'], [98, 225, '390x900 at 400%'], [195, 450, '390x900 at 200%']]) {
    await cdp.send('Page.setFontSizes', { fontSizes: { standard: 16, fixed: 16 } });
    await p.setViewportSize({ width: w, height: h });
    await boot(); await p.waitForTimeout(500);
    await p.fill('#linkInput', 'https://www.youtube.com/watch?v=dQw4w9WgXcQ');
    await p.click('#loadBtn');
    await p.waitForFunction(() => Number(document.getElementById('seek').value) >= 9, null, { timeout: 9000 });
    await p.waitForTimeout(1200);
    await p.evaluate(() => { window.scrollTo({ top: Math.round(document.documentElement.scrollHeight * 0.5), behavior: 'instant' }); window.dispatchEvent(new Event('scroll')); });
    let prev = '', same = 0;
    for (let i = 0; i < 12 && same < 3; i++) { await p.waitForTimeout(300);
      const sig = await p.evaluate(() => { const d = document.getElementById('playerDock'); if (!d) return 'none'; const r = d.getBoundingClientRect(); return Math.round(r.width) + 'x' + Math.round(r.height); });
      if (sig === prev) same++; else { same = 0; prev = sig; } }
    const m = await p.evaluate(() => {
      const d = document.getElementById('playerDock'), r = d.getBoundingClientRect();
      const b = (e) => { const q = e.getBoundingClientRect(); return { x: Math.round(q.left), y: Math.round(q.top), w: Math.round(q.width), h: Math.round(q.height), right: Math.round(q.right), bottom: Math.round(q.bottom) }; };
      const t = document.getElementById('miniTime'), fr = document.getElementById('frameBox');
      // an element inside a scroller that the dock contains is content the scroller can bring into view, not something
      // the card cut off - the same distinction this lane has had to make all day
      const inScroller = (e) => { for (let n = e.parentElement; n && n !== d; n = n.parentElement) { const cs = getComputedStyle(n); if (cs.overflowY === 'auto' || cs.overflowY === 'scroll' || cs.overflowX === 'auto' || cs.overflowX === 'scroll') return true; } return false; };
      const below = [...d.querySelectorAll('*')].filter((e) => { const q = e.getBoundingClientRect(); return q.width > 4 && q.height > 4 && e.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true }) && q.bottom > r.bottom + 1 && !inScroller(e); })
        .map((e) => ((e.id || e.className || e.tagName) + '').slice(0, 18));
      return { dock: b(d), vh: innerHeight, vw: innerWidth, time: t && !t.hidden ? b(t) : null, timeText: t ? t.textContent.trim() : null,
        frame: fr ? b(fr) : null, title: getComputedStyle(document.getElementById('miniTitle')).display, below: below.slice(0, 6), belowCount: below.length,
        sideways: document.documentElement.scrollWidth - document.documentElement.clientWidth };
    });
    assert.ok(m.time, label + ': the time readout is there');
    assert.ok(m.time.y >= m.dock.y - 1 && m.time.bottom <= m.dock.bottom + 1 && m.time.x >= m.dock.x - 1 && m.time.right <= m.dock.right + 1,
      label + ': the time readout sits inside the card, uncut (' + JSON.stringify(m.time) + ' in ' + JSON.stringify(m.dock) + ')');
    assert.equal(m.belowCount, 0, label + ': nothing in the dock is cut off its bottom edge (' + JSON.stringify(m.below) + ')');
    assert.ok(m.dock.h <= m.vh - 31, label + ': the card stays inside round 8747\'s cap (' + m.dock.h + ' of ' + m.vh + ')');
    assert.ok(m.frame && m.frame.h >= 36, label + ': the preview keeps a usable height (' + (m.frame && m.frame.h) + ')');
    assert.equal(m.sideways, 0, label + ': the page does not scroll sideways (' + m.sideways + ')');
    // the tools row is hidden only below 215px of viewport, where there is no room for it as well as the bar and the
    // time; there the route back is round 7636's tap layer over the preview, so that is what the guard asks for instead
    const stripShown = await p.evaluate(() => { const t = document.getElementById('miniTools'); return t ? t.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true }) && t.getBoundingClientRect().height > 4 : false; });
    if (stripShown) {
      for (const id of ['miniPlay', 'miniClose']) {
        const t = await hitInStrip(id);
        assert.ok(t.w >= 44 && t.h >= 44 && t.ok, label + ': ' + id + ' keeps a 44px target and answers a tap once scrolled into the row (' + JSON.stringify(t) + ')');
      }
    } else {
      const tap = await p.evaluate(() => {
        const e = document.getElementById('miniTap7636'); if (!e) return null;
        const b = e.getBoundingClientRect(); const x = Math.round(b.left + b.width / 2), y = Math.round(b.top + b.height / 2);
        const top = document.elementFromPoint(x, y);
        return { w: Math.round(b.width), h: Math.round(b.height), ok: !!(top && (top === e || e.contains(top))) };
      });
      assert.ok(tap && tap.w > 8 && tap.h > 8 && tap.ok, label + ': with the tools row gone the preview still takes the tap back (' + JSON.stringify(tap) + ')');
    }
    console.log('-- ' + label + ' (' + m.vw + 'x' + m.vh + '): dock ' + m.dock.w + 'x' + m.dock.h + ' at y ' + m.dock.y + '..' + m.dock.bottom + ', frame ' + m.frame.w + 'x' + m.frame.h + ', time "' + m.timeText + '" ' + m.time.w + 'x' + m.time.h + ' inside, title ' + m.title + ', ' + m.belowCount + ' children below the card, sideways ' + m.sideways);
  }
});
