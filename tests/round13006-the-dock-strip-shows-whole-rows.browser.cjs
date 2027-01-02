// Round 13006 (worker 8): the docked mini player's control strip in landscape is 64px - one 44px row plus 14px of the
// next - so its second row of controls showed as a sliver. The drag handle, which the dock inserts first on purpose,
// measured 8px of its 44 at 844x390 and its centre hit-tested to the seek bar. This round gives the strip two whole
// rows at the standard text size (2 * 44 + 6 gap + 12 padding = 106px) so the row the scroll hides is hidden whole
// and the row it shows is shown whole. At large text the 200px column fits one chip per row, which the lane note
// records as the landscape card's own problem, so the assertion here is the standard size only.
const assert = require('node:assert/strict');
require('./round445-harness.cjs')(async ({ p, c, boot }) => {
  const cdp = await c.newCDPSession(p);
  await cdp.send('Page.enable');
  await c.route('**youtube-nocookie.com/embed/**', (route) => route.fulfill({ status: 200, contentType: 'text/html',
    body: '<script>var n=0,t=setInterval(function(){parent.postMessage(JSON.stringify({event:"onReady"}),"*");parent.postMessage(JSON.stringify({event:"infoDelivery",info:{currentTime:10,duration:100}}),"*");if(++n>=6)clearInterval(t);},300);</script>' }));
  for (const [w, h] of [[844, 390], [568, 320]]) {
    await cdp.send('Page.setFontSizes', { fontSizes: { standard: 16, fixed: 16 } });
    await p.setViewportSize({ width: w, height: h });
    await boot(); await p.waitForTimeout(500);
    await p.fill('#linkInput', 'https://www.youtube.com/watch?v=dQw4w9WgXcQ');
    await p.click('#loadBtn');
    await p.waitForFunction(() => Number(document.getElementById('seek').value) >= 9, null, { timeout: 30000 });
    await p.waitForTimeout(1200);
    await p.evaluate(() => { window.scrollTo({ top: Math.round(document.documentElement.scrollHeight * 0.5), behavior: 'instant' }); window.dispatchEvent(new Event('scroll')); });
    await p.waitForFunction(() => document.getElementById('playerDock').classList.contains('is-mini'), null, { timeout: 6000 });
    // The dock slides in with a scale(.92) entrance, so a reading taken mid-animation is 41px for a 44px chip. Settle
    // on four identical dock readings before measuring anything.
    let prev = '', same = 0;
    for (let i = 0; i < 16 && same < 3; i++) {
      await p.waitForTimeout(300);
      const sig = await p.evaluate(() => { const d = document.getElementById('playerDock'), t = document.getElementById('miniTools');
        if (!d || !t) return 'none'; const r = d.getBoundingClientRect(), s2 = t.getBoundingClientRect();
        const g = document.getElementById('miniGrip302'), gb = g ? g.getBoundingClientRect() : { height: 0 };
        return [Math.round(r.width), Math.round(r.height), Math.round(s2.height), Math.round(gb.height)].join('x'); });
      if (sig === prev) same++; else { same = 0; prev = sig; }
    }
    await p.waitForTimeout(200);
    const m = await p.evaluate(() => {
      const strip = document.getElementById('miniTools'), s = strip.getBoundingClientRect();
      strip.scrollTop = 0; strip.scrollLeft = 0;
      const one = (id) => { const e = document.getElementById(id); const b = e.getBoundingClientRect();
        const inside = b.top >= s.top - 1 && b.bottom <= s.bottom + 1 && b.left >= s.left - 1 && b.right <= s.right + 1;
        const hit = document.elementFromPoint(Math.round((b.left + b.right) / 2), Math.round((b.top + b.bottom) / 2));
        return { id, top: Math.round(b.top), bottom: Math.round(b.bottom), h: Math.round(b.height), inside, self: !!(hit && (hit === e || e.contains(hit))), hit: hit ? (hit.id || hit.tagName) : null }; };
      const kids = [...strip.children].filter((e) => e.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true }));
      const firstRows = kids.map((e) => { const b = e.getBoundingClientRect();
        return { n: (e.id || e.className).toString().slice(0, 18), h: Math.round(b.height), whole: b.top >= s.top - 1 && b.bottom <= s.bottom + 1, cut: b.top < s.bottom && b.bottom > s.bottom + 1 }; });
      return { strip: { top: Math.round(s.top), bottom: Math.round(s.bottom), h: Math.round(s.height) }, grip: one('miniGrip302'), back: one('miniBack'), close: one('miniClose'),
        partial: firstRows.filter((k) => k.cut).map((k) => k.n + ' (' + k.h + ' tall, ' + Math.round(s.bottom - 0) + ')') };
    });
    const tag = w + 'x' + h;
    assert.ok(m.grip.inside, tag + ': #miniGrip302 is not whole inside the strip without scrolling - it sits ' + m.grip.top + '..' + m.grip.bottom + ' (' + m.grip.h + ' tall) against a strip of ' + m.strip.top + '..' + m.strip.bottom + ' (' + m.strip.h + ')');
    assert.ok(m.grip.self, tag + ': #miniGrip302 centre hit-tests to ' + m.grip.hit + ', not to itself');
    console.log('PASS ' + tag + ': strip ' + m.strip.h + ' tall, grip ' + m.grip.h + ' whole and hittable; cut rows ' + JSON.stringify(m.partial));
  }
});
