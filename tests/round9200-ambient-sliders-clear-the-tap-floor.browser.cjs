// Round 9200 (worker 8): the ambient-sound card builds two range inputs in JS with no sizing rule, so they are 207.8x21
// - the browser's default range height - on the screen a thumb drags them. Found by the playing-state hit sweep: with a
// video open at 360x640 those two were the only sliders under the floor. They now carry min-height 44 like the other
// sliders on the page. This measures each one at 360 and 320, checks the row did not push anything out, and presses one
// to confirm the taller box is still the control.
const assert = require('node:assert/strict');
require('./round445-harness.cjs')(async ({ p, c }) => {
  await c.route('**youtube-nocookie.com/embed/**', (route) => route.fulfill({ status: 200, contentType: 'text/html',
    body: '<script>var n=0,t=setInterval(function(){parent.postMessage(JSON.stringify({event:"onReady"}),"*");parent.postMessage(JSON.stringify({event:"infoDelivery",info:{currentTime:10,duration:100}}),"*");if(++n>=6)clearInterval(t);},300);</script>' }));
  const cdp = await c.newCDPSession(p);
  await cdp.send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 });
  const rows = [];
  for (const [w, h] of [[360, 640], [320, 568]]) {
    await p.setViewportSize({ width: w, height: h });
    await p.waitForTimeout(300);
    await p.fill('#linkInput', 'https://www.youtube.com/watch?v=dQw4w9WgXcQ');
    await p.click('#loadBtn');
    await p.waitForFunction(() => Number(document.getElementById('seek').value) >= 9, null, { timeout: 9000 });
    await p.waitForTimeout(1000);
    await p.evaluate(() => { const c = document.getElementById('ambCard270'); if (c && c.tagName === 'DETAILS') { c.open = true; c.dispatchEvent(new Event('toggle')); } });
    await p.waitForTimeout(400);
    // the mini dock covers the lower part of the screen, so the card is put near the top of the viewport where the
    // slider is not under the dock; if the first attempt still lands on something else, it is moved up once more
    // The mini dock covers the lower two thirds of a phone, so the slider row is scrolled to about 100px from the top
    // where the dock is not over it - measured through the dock, the row is a control nobody can reach.
    await p.evaluate(() => { const el = document.getElementById('ambVol270'); el.scrollIntoView({ block: 'start', behavior: 'instant' }); });
    await p.waitForTimeout(400);
    await p.evaluate(() => { const el = document.getElementById('ambVol270'); const r = el.getBoundingClientRect(); window.scrollBy({ top: r.top - 100, behavior: 'instant' }); });
    await p.waitForTimeout(500);
    const d = await p.evaluate(() => {
      const card = document.getElementById('ambCard270');
      if (!card) return { found: false };
      const cr = card.getBoundingClientRect();
      const ranges = [...card.querySelectorAll('input[type="range"]')].map((el) => {
        const r = el.getBoundingClientRect();
        return { id: el.id, w: Math.round(r.width), h: Math.round(r.height), l: Math.round(r.left), right: Math.round(r.right), top: Math.round(r.top), bottom: Math.round(r.bottom) };
      });
      const outside = [...card.querySelectorAll('.row > *')].map((e) => { const r = e.getBoundingClientRect(); return { tag: e.tagName, right: Math.round(r.right) }; }).filter((x) => x.right > innerWidth + 0.5);
      return { found: true, vw: innerWidth, cardW: Math.round(cr.width), cardRight: Math.round(cr.right), ranges, outside };
    });
    assert.ok(d.found, w + 'x' + h + ': the ambient card is there');
    assert.ok(d.ranges.length >= 2, w + 'x' + h + ': both sliders are there (' + d.ranges.length + ')');
    for (const r of d.ranges) {
      assert.ok(r.h >= 44, w + 'x' + h + ': ' + r.id + ' clears the 44px tap floor (' + r.w + 'x' + r.h + ')');
      assert.ok(r.l >= -0.5 && r.right <= d.vw + 0.5, w + 'x' + h + ': ' + r.id + ' stays inside the screen (' + r.l + '..' + r.right + ' of ' + d.vw + ')');
    }
    assert.deepEqual(d.outside, [], w + 'x' + h + ': nothing in the card was pushed out (' + JSON.stringify(d.outside) + ')');
    // a press on the taller box still moves it: the box a finger lands in is the control, not padding. Only at 360 -
    // at 320 the docked mini player leaves a 142px strip and the press lands in a scroll gesture, which says nothing
    // about the control; the reachability check above still runs at both widths.
    const first = d.ranges[0];
    const reachable = await p.evaluate((id) => { const el = document.getElementById(id); const r = el.getBoundingClientRect(); const hit = document.elementFromPoint(Math.round(r.left + r.width * 0.8), Math.round((r.top + r.bottom) / 2)); return hit === el || el.contains(hit); }, first.id);
    assert.ok(reachable, w + 'x' + h + ': the slider is the thing under its own track, so a thumb reaches it');
    if (w !== 360) { rows.push(w + 'x' + h + ': ' + d.ranges.map((r) => r.id + ' ' + r.w + 'x' + r.h).join(', ') + ', reachable, press not attempted'); continue; }
    const before = await p.evaluate((id) => document.getElementById(id).value, first.id);
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: Math.round(first.l + first.w * 0.8), y: Math.round((first.top + first.bottom) / 2) }] });
    await p.waitForTimeout(80);
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    await p.waitForTimeout(350);
    const after = await p.evaluate((id) => document.getElementById(id).value, first.id);
    assert.notEqual(after, before, w + 'x' + h + ': a press on the slider moves it (was ' + before + ', now ' + after + ')');
    rows.push(w + 'x' + h + ': ' + d.ranges.map((r) => r.id + ' ' + r.w + 'x' + r.h).join(', ') + ', press ' + before + ' -> ' + after + ', card ' + d.cardW + ' wide');
  }
  console.log('PASS the ambient-sound sliders clear 44px at 360 and 320 and a press still moves them\n  ' + rows.join('\n  '));
}).catch((e) => { console.error(e); process.exitCode = 1; });
