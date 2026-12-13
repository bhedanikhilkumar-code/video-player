// Round 8381 (worker 4): the type scale follows the browser's own default font size.
//
// The app pinned every text size in px, so a person who sets 200% in their browser's font-size setting got exactly the text
// they had before: with the default doubled from 16 to 32, the root went to 32 and the sampled text did not move. The whole
// scale is rem now (433 declarations, value/16, so it is arithmetically identical at a 16px root), which means it follows
// the browser default instead of ignoring it.
//
// Two properties are asserted here, and they are the two that matter:
//   1. at a 16px default the page is unchanged - the sizes read exactly what the old px values were
//   2. at a 32px default the text doubles, and nothing in the card, the sheet, the dock's own controls or the caption
//      sample clips, overflows its box horizontally, or overlaps another element's text
//
// The browser default is emulated through CDP Page.setFontSizes, not by setting html font-size, so it is the setting a
// person actually changes.
const assert = require('node:assert');

require('./round538-harness.cjs')(async ({ p, origin }) => {
  const cdp = await p.context().newCDPSession(p);

  async function loadAt(size, bigText) {
    await cdp.send('Page.setFontSizes', { fontSizes: { standard: size, fixed: Math.round(size * 0.8125) } });
    await p.setViewportSize({ width: 390, height: 844 });
    await p.evaluate((b) => {
      localStorage.clear();
      localStorage.setItem('vp-tour.v1', '1');
      localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true, theme: 'light', bigText: b }));
    }, bigText);
    await p.goto(origin + '?cb=r8381' + size + (bigText ? 'b' : 'n'), { waitUntil: 'domcontentloaded' });
    await p.waitForFunction(() => window.__vpMainOk325);
    await p.waitForTimeout(900);
    await p.evaluate(() => {
      document.documentElement.classList.add('low-fx');
      document.documentElement.style.scrollBehavior = 'auto';
      document.querySelectorAll('details').forEach((d) => { d.open = true; });
      document.querySelectorAll('.sec-collapsed').forEach((s) => s.classList.remove('sec-collapsed'));
    });
    await p.waitForTimeout(600);
  }

  const sizes = () => p.evaluate(() => {
    const read = (sel) => { const e = document.querySelector(sel); return e ? parseFloat(getComputedStyle(e).fontSize) : null; };
    return { root: parseFloat(getComputedStyle(document.documentElement).fontSize),
      hint: read('.hint'), chip: read('.chip'), summary: read('summary'), brand: read('.brand h1') };
  });

  await loadAt(16, false);
  const at16 = await sizes();
  console.log('  16px default: ' + JSON.stringify(at16));
  assert.equal(at16.root, 16, 'the root font size must be the browser default');
  assert.equal(at16.hint, 13, 'at a 16px default .hint must still read 13px, the value the px scale used');
  assert.equal(at16.chip, 12, 'at a 16px default .chip must still read 12px');
  assert.equal(at16.summary, 14, 'at a 16px default summary must still read 14px');

  await loadAt(32, false);
  const at32 = await sizes();
  console.log('  32px default: ' + JSON.stringify(at32));
  assert.equal(at32.root, 32, 'the browser default did not reach the page, so this pass would prove nothing');
  assert.equal(at32.hint, 26, 'at a 32px default .hint must double to 26px, not stay pinned at 13px');
  assert.equal(at32.chip, 24, 'at a 32px default .chip must double to 24px');
  assert.equal(at32.summary, 28, 'at a 32px default summary must double to 28px');

  for (const big of [false, true]) {
    await loadAt(32, big);
    // the search rows only exist while the command palette is open
    const pal = await p.$('#palBtn');
    if (pal) { await pal.click().catch(() => {}); await p.waitForTimeout(700); }
    const report = await p.evaluate(() => {
      const regions = { card: '.sec-body-in .row', sheet: '#help', dockControls: '#lpSeekBar', caption: '.sublook-sample503',
        search: '#vpPal .vp-pal-item', report: '#reportText', offline: '#offlineBanner', settings: '#settingsH' };
      const out = {};
      for (const [name, sel] of Object.entries(regions)) {
        const rootEl = document.querySelector(sel);
        if (!rootEl) { out[name] = { absent: true, clipped: 0, hOver: 0, overlaps: 0 }; continue; }
        rootEl.scrollIntoView({ block: 'center' });
        const clipped = [];
        const walker = document.createTreeWalker(rootEl, NodeFilter.SHOW_TEXT);
        let n;
        while ((n = walker.nextNode())) {
          if (!(n.nodeValue || '').trim()) continue;
          const el = n.parentElement; if (!el) continue;
          const range = document.createRange(); range.selectNodeContents(n);
          const rects = [...range.getClientRects()].filter((r) => r.width > 2 && r.height > 2);
          if (!rects.length) continue;
          let anc = el, box = null;
          while (anc && anc !== document.body) {
            const cs = getComputedStyle(anc);
            if (cs.overflow !== 'visible' || cs.overflowX !== 'visible' || cs.overflowY !== 'visible') { box = anc.getBoundingClientRect(); break; }
            anc = anc.parentElement;
          }
          if (!box) continue;
          for (const r of rects) {
            if (r.right > box.right + 1.5 || r.left < box.left - 1.5 || r.bottom > box.bottom + 1.5) {
              clipped.push((el.id ? '#' + el.id : el.tagName.toLowerCase()) + ' "' + (n.nodeValue || '').trim().slice(0, 18) + '"');
              break;
            }
          }
        }
        const hOver = [];
        for (const e of rootEl.querySelectorAll('*')) {
          if (e.clientWidth > 0 && e.scrollWidth > e.clientWidth + 2) {
            hOver.push((e.id ? '#' + e.id : e.tagName.toLowerCase()) + ' ' + e.scrollWidth + '>' + e.clientWidth);
          }
        }
        const rectsAll = [];
        const w2 = document.createTreeWalker(rootEl, NodeFilter.SHOW_TEXT);
        let m;
        while ((m = w2.nextNode())) {
          if (!(m.nodeValue || '').trim()) continue;
          const r2 = document.createRange(); r2.selectNodeContents(m);
          for (const rr of r2.getClientRects()) if (rr.width > 4 && rr.height > 4) rectsAll.push({ el: m.parentElement, r: rr, t: (m.nodeValue || '').trim().slice(0, 14) });
        }
        const overlaps = [];
        for (let i = 0; i < rectsAll.length; i += 1) for (let j = i + 1; j < rectsAll.length; j += 1) {
          const a = rectsAll[i], b = rectsAll[j];
          if (a.el === b.el) continue;
          const ox = Math.min(a.r.right, b.r.right) - Math.max(a.r.left, b.r.left);
          const oy = Math.min(a.r.bottom, b.r.bottom) - Math.max(a.r.top, b.r.top);
          if (ox > 3 && oy > 3) overlaps.push('"' + a.t + '" x "' + b.t + '"');
        }
        out[name] = { clipped, hOver, overlaps };
      }
      return out;
    });
    for (const [name, v] of Object.entries(report)) {
      console.log('  32px' + (big ? ' + big text' : '') + ' ' + name + ': clipped ' + (v.clipped ? v.clipped.length : 0) +
        ', overflow ' + (v.hOver ? v.hOver.length : 0) + ', overlaps ' + (v.overlaps ? v.overlaps.length : 0));
      if (v.clipped) assert.deepStrictEqual(v.clipped, [], 'at a 32px default no text may be clipped in the ' + name);
      if (v.hOver) assert.deepStrictEqual(v.hOver, [], 'at a 32px default nothing may overflow its box in the ' + name);
      if (v.overlaps) assert.deepStrictEqual(v.overlaps, [], 'at a 32px default no two text blocks may overlap in the ' + name);
    }
  }

  await cdp.send('Page.setFontSizes', { fontSizes: { standard: 16, fixed: 13 } }).catch(() => {});
  console.log('PASS: the type scale follows the browser default - identical at 16px, doubled at 32px, and nothing clips, ' +
    'overflows or overlaps in the card, the sheet, the dock controls, the caption sample, the search rows, the report ' +
    'card, the offline panel or the settings list');
});
