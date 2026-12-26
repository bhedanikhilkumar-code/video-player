// Round 8380 (worker 4): the text on the surfaces this lane is responsible for keeps 4.5:1 in both themes.
//
// The instrument matters as much as the assertion. Two earlier attempts at a text-contrast sweep read "uniform" because
// the clip was built from a rect read while the page was still scrolling, and a third found no ink at all because it
// looked for a non-background colour with a 5% share - at 12 to 14px every glyph pixel is an antialiased blend, so no
// blend ever reaches a share and the search finds nothing. This file therefore:
//
//   - settles the element first (two agreeing rect reads 200ms apart, no running animation), which is what
//     tests/w4-measure.cjs settle() is for
//   - asserts the sampled region holds at least two colours before any ratio is computed, so a clip that missed the
//     glyphs fails loudly instead of reading as a pass
//   - takes the ink as the farthest pixel from the background inside the glyph rects, which is the glyph core
//
// Measured on the tree it was written on, in both themes: switch-help431 and dwell-help432 7.39:1 light and 8.46:1 dark,
// .feat 7.11 / 8.32, .chip 17.17 / 13.02, summary 17.17 / 14.69, .hint 7.39 / 8.46, .r239-desc 7.32 / 6.25. Every one
// clears 4.5:1.
const assert = require('node:assert');
const { decodePNG, settle } = require('./w4-measure.cjs');
const srgb = (c) => { const v = c / 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); };
const lum = (c) => 0.2126 * srgb(c[0]) + 0.7152 * srgb(c[1]) + 0.0722 * srgb(c[2]);
const ratio = (a, b) => { const l1 = lum(a), l2 = lum(b); return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05); };
require('./round538-harness.cjs')(async ({ p, origin, openSource }) => {
  const targets = ['.switch-help431', '.dwell-help432', '.feat', '.chip', 'summary', '.hint', '.r239-desc', '.ch-item .chip'];
  for (const theme of ['light', 'dark']) {
    await p.setViewportSize({ width: 390, height: 844 });
    await p.evaluate((t) => { localStorage.clear(); localStorage.setItem('vp-tour.v1','1');
      localStorage.setItem('vp-prefs.v1', JSON.stringify({lang:'en',langPick360:true,lowFxHinted:true,theme:t})); }, theme);
    await p.goto(origin + '?cb=tc2' + theme, { waitUntil: 'domcontentloaded' });
    await p.waitForFunction(() => window.__vpMainOk325);
    await p.waitForTimeout(800);
    await p.evaluate(() => { document.documentElement.classList.add('low-fx'); document.documentElement.style.scrollBehavior='auto';
      document.querySelectorAll('details').forEach(d=>{d.open=true});
      document.querySelectorAll('.sec-collapsed').forEach(s=>s.classList.remove('sec-collapsed')); });
    await p.waitForTimeout(500);
    const measureTarget = async (sel) => {
      const tagged = await p.evaluate((sel) => {
        const all = [...document.querySelectorAll(sel)].filter((e) => e.getClientRects().length && !e.closest('[hidden]'));
        if (!all.length) return false;
        const e = all[0];
        e.dataset.probePrev = e.id;
        e.id = '__probeT';
        e.scrollIntoView({ block: 'center' });
        return true;
      }, sel);
      if (!tagged) { console.log('  ' + theme + ' ' + sel + ': absent'); return; }
      await settle(p, '__probeT');
      const g = await p.evaluate(() => {
        const e = document.getElementById('__probeT');
        const walker = document.createTreeWalker(e, NodeFilter.SHOW_TEXT);
        const rects = []; let n;
        while ((n = walker.nextNode())) {
          if (!(n.nodeValue || '').trim()) continue;
          const r = document.createRange(); r.selectNodeContents(n);
          for (const rr of r.getClientRects()) if (rr.width > 2 && rr.height > 4) rects.push([rr.left, rr.top, rr.width, rr.height]);
        }
        if (!rects.length) return null;
        const xs = rects.map((r) => r[0]), ys = rects.map((r) => r[1]);
        const xe = rects.map((r) => r[0] + r[2]), ye = rects.map((r) => r[1] + r[3]);
        const clip = { x: Math.max(0, Math.floor(Math.min(...xs)) - 2), y: Math.max(0, Math.floor(Math.min(...ys)) - 2),
          width: Math.ceil(Math.max(...xe) - Math.min(...xs)) + 4, height: Math.ceil(Math.max(...ye) - Math.min(...ys)) + 4 };
        const out = { clip, rects, size: parseFloat(getComputedStyle(e).fontSize), text: (e.textContent || '').trim().slice(0, 24),
          inView: Math.min(...ys) >= 0 && Math.max(...ye) <= 844 };
        // Round 8446 (worker 4): the tag used to be removed with removeAttribute('id'), which did not restore the id
        // the element already had - it deleted it. On the boot page nothing repainted afterwards, so no test noticed;
        // the first state that loads a file repaints a line by id and threw "Cannot set properties of null (setting
        // 'textContent')" twice, once per theme. The tag gives the id back now.
        if (e.dataset.probePrev) { e.id = e.dataset.probePrev; delete e.dataset.probePrev; } else { e.removeAttribute('id'); }
        return out;
      });
      assert.ok(g, theme + ' ' + sel + ': the element has no text rects to sample');
      assert.ok(g.inView, theme + ' ' + sel + ': the element did not settle inside the viewport, so the clip would read the wrong place');
      const img = decodePNG(await p.screenshot({ clip: g.clip }));
      const counts = new Map();
      for (const [x, y, w, h] of g.rects) {
        for (let yy = Math.max(0, Math.floor(y - g.clip.y)); yy <= Math.min(img.h - 1, Math.ceil(y + h - g.clip.y)); yy += 1) {
          for (let xx = Math.max(0, Math.floor(x - g.clip.x)); xx <= Math.min(img.w - 1, Math.ceil(x + w - g.clip.x)); xx += 1) {
            const k = img.px(xx, yy).join(','); counts.set(k, (counts.get(k) || 0) + 1);
          }
        }
      }
      assert.ok(counts.size >= 2, theme + ' ' + sel + ': the sampled region holds one colour only, so the clip missed the ' +
        'glyphs - this is an instrument failure, not a contrast result');
      const total = [...counts.values()].reduce((a, b) => a + b, 0);
      const bg = [...counts.entries()].sort((a, b) => b[1] - a[1])[0][0].split(',').map(Number);
      // The ink of antialiased text is the extreme colour inside its own glyph rects, not the most common non-background
      // cluster: at 12-14px every glyph pixel is a blend, so no blend reaches a 5% share and a frequency floor finds
      // nothing. The farthest pixel from the background is the glyph core.
      let ink = null, inkD = 0;
      for (const [k] of counts) { const c = k.split(',').map(Number);
        const d = Math.abs(c[0]-bg[0]) + Math.abs(c[1]-bg[1]) + Math.abs(c[2]-bg[2]); if (d > inkD) { inkD = d; ink = c; } }
      assert.ok(inkD >= 20, theme + ' ' + sel + ': no pixel in the glyph rects is distinguishable from the background ' +
        '(max distance ' + inkD + '), which means the text was not sampled');
      const need = g.size >= 24 ? 3 : 4.5;
      const r = ratio(ink, bg);
      console.log('  ' + theme + ' ' + sel + ' (' + g.size + 'px, ' + counts.size + ' colours): ' + r.toFixed(2) + ':1');
      assert.ok(r >= need, theme + ' ' + sel + ' reads ' + r.toFixed(2) + ':1 against a ' + need + ':1 floor: "' + g.text + '"');
    };
    for (const sel of targets) await measureTarget(sel);

    // Round 8446 (worker 4): the same instrument on the page a person is on while a file plays. Every target below
    // exists only in that state, so the loop above could not see it however long it ran - the contrast sweeps in this
    // lane, this one included, had only ever measured the boot page. #lpMuteBtn rather than the first .chip in the row:
    // the first two are Prev and Next, which are disabled with one file open, and WCAG's contrast rule does not apply
    // to an inactive control, so measuring them would report a floor the app is not bound by.
    await openSource();
    await p.waitForTimeout(1200);
    await p.evaluate(() => { document.querySelectorAll('details').forEach((d) => { d.open = true; }); });
    for (const sel of ['#lpEndsAtRow400', '#lpMuteBtn', '#lpLoopH']) await measureTarget(sel);

    // And with a loop pair set: the line above the two handles carries the words, since the handles themselves are
    // sliders whose only text is the aria-label.
    await p.evaluate(() => { document.getElementById('lpSetA').click(); });
    await p.waitForTimeout(400);
    await p.evaluate(() => { const v = document.getElementById('lpVideo'); v.currentTime = Math.max(0.4, (v.duration || 2) / 2); });
    await p.waitForTimeout(400);
    await p.evaluate(() => { document.getElementById('lpSetB').click(); });
    await p.waitForTimeout(800);
    for (const sel of ['#lpLoopBox .hint', '#lpLoopBox .row']) await measureTarget(sel);
  }
  console.log('PASS: every sampled surface keeps its text above the 4.5:1 floor in both themes, with a clip that is proven ' +
    'to contain more than one colour before any ratio is computed');
});
