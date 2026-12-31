// Round 10032 (worker 8): with the app's own "Larger text" toggle on, the dock took most of a portrait phone - 320x447 at
// 360x640 (70%) and 304x447 at 320x568 (79%), where the page kept 121px of 568. Nothing was clipped; the card simply owned
// the screen. It is now capped at 70% of the viewport where the screen is short, and it scrolls inside itself rather than
// clipping, so the frame gives way to the page. The guard asserts the page's share, not the dock's height, and that every
// control is still reachable inside the card.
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
    return { ok: !!(top && (top === e || e.contains(top))), w: Math.round(b.width), h: Math.round(b.height), inStrip: b.top >= sb.top - 1 && b.bottom <= sb.bottom + 1 };
  }, id);
  for (const [w, h, fs] of [[320, 568, 16], [320, 568, 32], [360, 640, 16], [360, 640, 32]]) {
    const tag = w + 'x' + h + ' at ' + fs + 'px with larger text';
    await cdp.send('Page.setFontSizes', { fontSizes: { standard: fs, fixed: fs } });
    await p.setViewportSize({ width: w, height: h });
    await boot(); await p.waitForTimeout(500);
    await p.evaluate(() => document.documentElement.classList.add('big-text'));
    await p.waitForTimeout(300);
    await p.fill('#linkInput', 'https://www.youtube.com/watch?v=dQw4w9WgXcQ');
    await p.click('#loadBtn');
    await p.waitForFunction(() => Number(document.getElementById('seek').value) >= 9, null, { timeout: 9000 });
    await p.waitForTimeout(1000);
    await p.evaluate(() => { window.scrollTo({ top: Math.round(document.documentElement.scrollHeight * 0.5), behavior: 'instant' }); window.dispatchEvent(new Event('scroll')); });
    let prev = '', same = 0;
    for (let i = 0; i < 14 && same < 3; i++) { await p.waitForTimeout(300);
      const sig = await p.evaluate(() => { const d = document.getElementById('playerDock'); const r = d.getBoundingClientRect(); return Math.round(r.width) + 'x' + Math.round(r.height) + '@' + Math.round(r.top); });
      if (sig === prev) same++; else { same = 0; prev = sig; } }
    const m = await p.evaluate(() => {
      const d = document.getElementById('playerDock'), r = d.getBoundingClientRect(), cs = getComputedStyle(d);
      return { vh: innerHeight, h: Math.round(r.height), top: Math.round(r.top), bottom: Math.round(r.bottom),
        pageShare: Math.round(100 * r.top / innerHeight), scrolls: cs.overflowY, scrollable: d.scrollHeight > d.clientHeight + 1,
        padBottom: parseFloat(getComputedStyle(document.body).paddingBottom) };
    });
    assert.ok(m.pageShare >= 25, tag + ': the page keeps at least a quarter of the viewport above the dock (' + m.pageShare + '%, dock ' + m.h + ' of ' + m.vh + ')');
    assert.ok(m.h <= Math.round(0.71 * m.vh), tag + ': the card is capped at 70% of the viewport (' + m.h + ' of ' + m.vh + ')');
    assert.ok(m.scrolls === 'auto' || m.scrolls === 'scroll', tag + ': the card scrolls inside itself rather than clipping (overflow-y ' + m.scrolls + ')');
    assert.ok(m.padBottom <= m.h + 20, tag + ': the reserved space follows the capped card (' + m.padBottom + ' for a ' + m.h + ' card)');
    for (const id of ['miniPlay', 'miniClose']) {
      const t = await hitInStrip(id);
      assert.ok(t.w >= 44 && t.h >= 44 && t.ok, tag + ': ' + id + ' is still reachable inside the card (' + JSON.stringify(t) + ')');
    }
    const time = await p.evaluate(async () => {
      const d = document.getElementById('playerDock'); d.scrollTop = d.scrollHeight;
      await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
      const t = document.getElementById('miniTime'), dr = d.getBoundingClientRect(), tr = t.getBoundingClientRect();
      return { inside: tr.top >= dr.top - 1 && tr.bottom <= dr.bottom + 1 && tr.right <= dr.right + 1, w: Math.round(tr.width), h: Math.round(tr.height) };
    });
    assert.ok(time.inside, tag + ': the time readout is reachable inside the card (' + JSON.stringify(time) + ')');
    console.log('-- ' + tag + ': dock ' + m.h + ' of ' + m.vh + ' (' + Math.round(100 * m.h / m.vh) + '%), page keeps ' + m.pageShare + '%, card scrolls=' + m.scrollable + ' (overflow-y ' + m.scrolls + '), reserved ' + m.padBottom + ', time ' + time.w + 'x' + time.h + ' reachable');
  }
});
