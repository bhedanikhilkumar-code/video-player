// Round 10036 (worker 8): at a large browser default the gesture pad cuts its own labels.
// Measured at 360x640 with the default at 32px and touch emulation, the pad brought up above the fixed dock: the pad is
// 260 wide, its content is 365 (scrollWidth 365 against clientWidth 258), flex-wrap is nowrap and overflowX is hidden.
// So the left label reads "Double-" over "tap" over "-10s", the middle label becomes an 83x307 vertical column, and the
// right label sits at 285..398 with only its first letter visible at the pad's edge - 88px past it, and the pad does
// not scroll. elementFromPoint at the pad's centre returns gpLeft, so the pad is on screen and on top; the cut is real.
// At the 16px default the same three labels share one row in a 258-of-258 pad, so the round is about the large default
// only, and the second half of this test is what keeps it there.
const assert = require('node:assert/strict');
require('./round445-harness.cjs')(async ({ p, c, boot }) => {
  const cdp = await c.newCDPSession(p);
  await cdp.send('Page.enable');
  await cdp.send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 });
  await c.route('**youtube-nocookie.com/embed/**', (route) => route.fulfill({ status: 200, contentType: 'text/html',
    body: '<script>var n=0,t=setInterval(function(){parent.postMessage(JSON.stringify({event:"onReady"}),"*");parent.postMessage(JSON.stringify({event:"infoDelivery",info:{currentTime:10,duration:100}}),"*");if(++n>=6)clearInterval(t);},300);</script>' }));
  const measure = () => p.evaluate(() => {
    const pad = document.getElementById('gesturePad'), r = pad.getBoundingClientRect(), cs = getComputedStyle(pad);
    // the sticky feature band covers the top of the screen and the player card the middle, so sample the pad's own box
    // and count the points where the pad is what a finger would hit; that is the overlay check, done honestly.
    let hits = 0, samples = 0, firstHit = null;
    for (let y = Math.round(r.top) + 10; y < Math.round(r.bottom) - 6; y += 12) {
      for (const fx of [0.5, 0.2, 0.8]) {
        samples++;
        const e = document.elementFromPoint(Math.round(r.left + (r.right - r.left) * fx), y);
        if (e && e.closest && e.closest('#gesturePad')) { hits++; if (!firstHit) firstHit = e.id || e.className; }
      }
    }
    const labels = ['gpLeft', 'gp-vol', 'gpRight'].map((id) => {
      const e = document.getElementById(id); if (!e) return null;
      const b = e.getBoundingClientRect();
      return { id, top: Math.round(b.top), left: Math.round(b.left), right: Math.round(b.right), w: Math.round(b.width), h: Math.round(b.height),
        over: Math.round(b.right - r.right) };
    }).filter(Boolean);
    return { vw: document.documentElement.clientWidth, pad: { left: Math.round(r.left), right: Math.round(r.right), w: Math.round(r.width), h: Math.round(r.height), top: Math.round(r.top) },
      scroll: pad.scrollWidth, client: pad.clientWidth, overflow: cs.overflowX, wrap: cs.flexWrap,
      onTop: hits > 0, hits, samples, firstHit,
      scrollY: Math.round(window.scrollY), labels };
  });
  const load = async (fs) => {
    await cdp.send('Page.setFontSizes', { fontSizes: { standard: fs, fixed: fs } });
    await p.setViewportSize({ width: 360, height: 640 });
    await boot(); await p.waitForTimeout(600);
    await p.fill('#linkInput', 'https://www.youtube.com/watch?v=dQw4w9WgXcQ'); await p.click('#loadBtn');
    await p.waitForFunction(() => Number(document.getElementById('seek').value) >= 9, null, { timeout: 9000 });
    await p.waitForTimeout(1000);
    // the pad sits behind the fixed dock if it is merely scrolled into view, so raise it above the dock
    let prev = '', same = 0, m = null;
    for (let i = 0; i < 14 && same < 2; i++) {
      // the app scrolls back to the player on its own, so raise the pad on every pass and measure only after it is up
      await p.evaluate(() => { const g = document.getElementById('gesturePad'); window.scrollTo({ top: g.getBoundingClientRect().top + window.scrollY - 40, behavior: 'instant' }); });
      await p.waitForTimeout(280); m = await measure();

      const sig = JSON.stringify(m); if (sig === prev) same++; else { same = 0; prev = sig; }
    }
    return m;
  };
  // 1. the defect: a large default on a narrow phone
  const big = await load(32);
  assert.ok(big.hits >= 3, 'the gesture pad is on screen and reachable at a 32px default (' + big.hits + ' of ' + big.samples + ' sampled points inside the pad hit the pad itself)');
  const worst = big.labels.reduce((a, b) => (b.over > a.over ? b : a));
  assert.ok(big.scroll <= big.client + 1, 'the gesture pad holds its labels at a 32px default (content ' + big.scroll + ' against a ' + big.client + 'px box, ' + (big.scroll - big.client) + 'px cut, pad ' + big.pad.w + ' wide, wrap ' + big.wrap + ', overflowX ' + big.overflow + ')');
  assert.ok(worst.over <= 1, 'every gesture-pad label ends inside the pad at a 32px default (' + worst.id + ' ends ' + worst.over + 'px past the pad edge, pad ends at ' + big.pad.right + ')');
  // 2. the normal default is untouched: the three labels still share one row
  const small = await load(16);
  assert.ok(small.scroll <= small.client + 1, 'the gesture pad holds its labels at the 16px default (content ' + small.scroll + ' against ' + small.client + ')');
  const tops = small.labels.map((l) => l.top);
  assert.ok(Math.max.apply(null, tops) - Math.min.apply(null, tops) <= 2, 'at the 16px default the three labels still share one row (' + small.labels.map((l) => l.id + '@' + l.top).join(', ') + ')');
  assert.ok(small.pad.h < 160, 'and the pad keeps its normal height at the 16px default (' + small.pad.h + 'px)');
  console.log('PASS: at a 32px default the pad holds its labels (' + big.scroll + ' of ' + big.client + ', ' + big.pad.w + ' wide, ' + big.pad.h + ' tall, worst label ' + worst.id + ' ' + worst.over + 'px past); at 16px it is ' + small.scroll + ' of ' + small.client + ' with all three labels on one row at y' + tops.join('/') + ' and ' + small.pad.h + ' tall');
});
