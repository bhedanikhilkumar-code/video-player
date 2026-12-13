// Round 8381 (worker 4): the type scale follows the browser's own default font size, and a narrow layout never has to
// be scrolled sideways to reach its content.
//
// The app pinned every text size in px, so a person who sets 200% in their browser's font-size setting got exactly the text
// they had before: with the default doubled from 16 to 32, the root went to 32 and the sampled text did not move. The whole
// scale is rem now (433 declarations, value/16, so it is arithmetically identical at a 16px root), which means it follows
// the browser default instead of ignoring it.
//
// Two properties are asserted here, and they are the two that matter:
//   1. at a 16px default the page is unchanged - the sizes read exactly what the old px values were
//   2. at a 32px default the text doubles, and nothing in a region that is rendered clips, overflows its box
//      horizontally, or overlaps another element's text
//
// Every region is asserted rendered before it is measured, and the regions that are not rendered in this page state are
// printed as skipped rather than counted as clean. Three of them are: the dock's own controls need a loaded file, the
// caption sample sits in the controls panel a playing embed reveals, and the report preview sits in the help body, which
// starts hidden. The offline panel only exists offline, so it gets its own pass with the browser actually offline.
//
// The other half of the same property is zoom. Browser zoom enlarges the page and narrows the layout at once: 400% on a
// 1280px window leaves a 320px viewport. There the property is not text size but reflow - the page must not scroll
// sideways, and no region may need a sideways scroll, or a scroll in two directions at once, to reach its content. A
// region that stacks is correct; a region that scrolls sideways is the defect.
//
// Every region is asserted rendered before it is measured. A hidden region measures nothing, and a pass over a
// display:none element reads as clean while checking nothing - which is how the offline panel measured clean until it was
// brought into being here.
//
// The browser default is emulated through CDP Page.setFontSizes, not by setting html font-size, so it is the setting a
// person actually changes.
const assert = require('node:assert');

require('./round538-harness.cjs')(async ({ p, origin }) => {
  const cdp = await p.context().newCDPSession(p);

  // every region these checks walk. The offline panel is here too: it is display:none until the browser goes offline.
  const REGIONS = { card: '.sec-body-in .row', sheet: '#help', dockControls: '#lpSeekBar', caption: '.sublook-sample503',
    search: '#vpPal .vp-pal-item', report: '#reportText', settings: '#settingsH', offline: '#offlineBanner' };

  async function loadAt(size, bigText, width) {
    await cdp.send('Page.setFontSizes', { fontSizes: { standard: size, fixed: Math.round(size * 0.8125) } });
    await p.setViewportSize({ width: width || 390, height: 844 });
    await p.evaluate((b) => {
      localStorage.clear();
      localStorage.setItem('vp-tour.v1', '1');
      localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true, theme: 'light', bigText: b }));
    }, bigText);
    await p.goto(origin + '?cb=r8381' + size + (bigText ? 'b' : 'n') + (width || 390), { waitUntil: 'domcontentloaded' });
    await p.waitForFunction(() => window.__vpMainOk325);
    await p.waitForTimeout(900);
    await p.evaluate(() => {
      document.documentElement.classList.add('low-fx');
      document.documentElement.style.scrollBehavior = 'auto';
      document.querySelectorAll('details').forEach((d) => { d.open = true; });
      document.querySelectorAll('.sec-collapsed').forEach((s) => s.classList.remove('sec-collapsed'));
    });
    await p.waitForTimeout(600);
    // the search rows only exist while the command palette is open
    const pal = await p.$('#palBtn');
    if (pal) { await pal.click().catch(() => {}); await p.waitForTimeout(700); }
  }

  const sizes = () => p.evaluate(() => {
    const read = (sel) => { const e = document.querySelector(sel); return e ? parseFloat(getComputedStyle(e).fontSize) : null; };
    return { root: parseFloat(getComputedStyle(document.documentElement).fontSize),
      hint: read('.hint'), chip: read('.chip'), summary: read('summary'), brand: read('.brand h1') };
  });

  // One page-side pass over every region. deep also walks the text nodes (clipping) and the pairwise rects (overlaps);
  // the reflow pass only needs the box numbers, which are cheap.
  const measure = (deep) => p.evaluate(({ regions, deep }) => {
    const tag = (e) => (e.id ? '#' + e.id : e.tagName.toLowerCase() + (e.className && e.className.toString ? '.' + e.className.toString().trim().split(/\s+/)[0] : ''));
    const page = { innerWidth: window.innerWidth, scrollWidth: document.documentElement.scrollWidth, bodyScrollWidth: document.body.scrollWidth };
    const out = {};
    for (const [key, sel] of Object.entries(regions)) {
      const rootEl = document.querySelector(sel);
      if (!rootEl) { out[key] = { absent: true, rendered: false, clipped: [], overflowing: [], overlaps: [], twoD: [] }; continue; }
      rootEl.scrollIntoView({ block: 'center' });
      const rendered = rootEl.clientWidth > 0 && rootEl.clientHeight > 0;
      const overflowing = [];
      const twoD = [];
      // the region's own root counts: a box whose content is wider than the box is the defect, and skipping the root
      // would let a region that is itself a row (the card is one) overflow without being seen
      for (const e of [rootEl, ...rootEl.querySelectorAll('*')]) {
        if (e.clientWidth > 0 && e.scrollWidth > e.clientWidth + 2) {
          const cs = getComputedStyle(e);
          const scrollsX = cs.overflowX === 'auto' || cs.overflowX === 'scroll';
          overflowing.push(tag(e) + ' ' + e.scrollWidth + '>' + e.clientWidth + (scrollsX ? ' (scrolls sideways)' : ''));
        }
        const cs2 = getComputedStyle(e);
        const x = cs2.overflowX === 'auto' || cs2.overflowX === 'scroll';
        const y = cs2.overflowY === 'auto' || cs2.overflowY === 'scroll';
        if (x && y && e.scrollWidth > e.clientWidth + 2 && e.scrollHeight > e.clientHeight + 2) {
          twoD.push(tag(e) + ' ' + e.scrollWidth + 'x' + e.scrollHeight + '>' + e.clientWidth + 'x' + e.clientHeight);
        }
      }
      const clipped = [];
      const overlaps = [];
      if (deep) {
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
        const rectsAll = [];
        const w2 = document.createTreeWalker(rootEl, NodeFilter.SHOW_TEXT);
        let m;
        while ((m = w2.nextNode())) {
          if (!(m.nodeValue || '').trim()) continue;
          const r2 = document.createRange(); r2.selectNodeContents(m);
          for (const rr of r2.getClientRects()) if (rr.width > 4 && rr.height > 4) rectsAll.push({ el: m.parentElement, r: rr, t: (m.nodeValue || '').trim().slice(0, 14) });
        }
        for (let i = 0; i < rectsAll.length; i += 1) for (let j = i + 1; j < rectsAll.length; j += 1) {
          const a = rectsAll[i], b = rectsAll[j];
          if (a.el === b.el) continue;
          const ox = Math.min(a.r.right, b.r.right) - Math.max(a.r.left, b.r.left);
          const oy = Math.min(a.r.bottom, b.r.bottom) - Math.max(a.r.top, b.r.top);
          if (ox > 3 && oy > 3) overlaps.push('"' + a.t + '" x "' + b.t + '"');
        }
      }
      out[key] = { rendered, clipped, overflowing, overlaps, twoD };
    }
    return { page, regions: out };
  }, { regions: REGIONS, deep });

  function assertRendered(report, keys, where) {
    for (const k of keys) {
      const v = report.regions[k];
      assert.ok(v && v.rendered, 'the ' + k + ' region is not rendered ' + where + ', so measuring it would prove nothing');
    }
  }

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

  // the regions that are rendered in this page state, and therefore the ones this pass can speak for
  const ALWAYS = ['card', 'sheet', 'search'];

  // ---- the two regions that live inside the Help card's body ----
  // The report preview and the settings list are inside a .sec-body, which is a grid row that is 0fr and hidden until the
  // card is opened. Opening it by removing the hidden attribute lays the content out inside a collapsed row and clips it
  // by design, which reads as dozens of clipped text nodes that are not defects (see the synthetic-entry-point rule in
  // tests/w4-measure.cjs). So it is opened through its own toggle, and the card is checked to have grown to fit its body
  // before anything inside it is measured.
  async function openHelpCard() {
    const opened = await p.evaluate(() => {
      const rep = document.getElementById('reportText');
      const sec = rep && rep.closest('section');
      if (!sec) return { ok: false, why: 'no section around the report preview' };
      const btn = sec.querySelector('.sec-toggle');
      const body = sec.querySelector('.sec-body');
      // the shared page setup strips the collapsed class off every section, which leaves the class and the body's hidden
      // attribute disagreeing - a state the app never produces. Put the collapsed state back first, so the card's own
      // toggle opens it the way a person does: class off and body shown together.
      if (body && body.hidden && !sec.classList.contains('sec-collapsed')) sec.classList.add('sec-collapsed');
      const wasCollapsed = sec.classList.contains('sec-collapsed');
      if (btn && wasCollapsed) btn.click();
      return { ok: !!btn, hadToggle: !!btn, wasCollapsed };
    });
    assert.ok(opened.ok, 'the Help card must expose its own toggle, or the body cannot be opened the way the app opens it');
    await p.waitForTimeout(1200);
    const grew = await p.evaluate(() => {
      const rep = document.getElementById('reportText');
      const sec = rep.closest('section');
      const body = sec.querySelector('.sec-body');
      const sr = sec.getBoundingClientRect();
      const br = body ? body.getBoundingClientRect() : null;
      return { secH: Math.round(sr.height), bodyH: br ? Math.round(br.height) : -1, collapsed: sec.classList.contains('sec-collapsed'),
        reportW: Math.round(rep.getBoundingClientRect().width) };
    });
    console.log('  Help card opened through its toggle: section ' + grew.secH + 'px, body ' + grew.bodyH + 'px, collapsed ' +
      grew.collapsed + ', report preview ' + grew.reportW + 'px wide');
    assert.equal(grew.collapsed, false, 'the Help card did not open through its own toggle');
    assert.ok(grew.secH >= grew.bodyH - 2, 'the Help card must grow to fit its body before anything inside it is measured (' +
      grew.secH + 'px card vs ' + grew.bodyH + 'px body)');
    assert.ok(grew.reportW > 1, 'the report preview must be laid out once the card is open');
  }

  for (const [size, big] of [[32, false], [32, true]]) {
    await loadAt(size, big);
    await openHelpCard();
    const inside = await measure(true);
    const where = 'at a 32px default' + (big ? ' with bigger text on' : '') + ' inside the opened Help card';
    for (const name of ['report', 'settings']) {
      const v = inside.regions[name];
      console.log('  ' + where + ' ' + name + ': clipped ' + v.clipped.length + ', overflow ' + v.overflowing.length +
        ', overlaps ' + v.overlaps.length);
      assert.ok(v.rendered, 'the ' + name + ' region is not rendered ' + where + ', so measuring it would prove nothing');
      assert.deepStrictEqual(v.clipped, [], where + ' no text may be clipped in the ' + name);
      assert.deepStrictEqual(v.overflowing, [], where + ' nothing may overflow its box in the ' + name);
      assert.deepStrictEqual(v.overlaps, [], where + ' no two text blocks may overlap in the ' + name);
    }
  }

  for (const big of [false, true]) {
    await loadAt(32, big);
    const report = await measure(true);
    const where32 = 'at a 32px default' + (big ? ' with bigger text on' : '');
    const seen = Object.keys(report.regions).filter((k) => report.regions[k].rendered);
    const skipped = Object.keys(report.regions).filter((k) => !report.regions[k].rendered);
    console.log('  ' + where32 + ': measured ' + seen.join('/') + ', not rendered ' + skipped.join('/'));
    assertRendered(report, ALWAYS, where32);
    for (const name of seen) {
      const v = report.regions[name];
      console.log('  ' + where32 + ' ' + name + ': clipped ' + v.clipped.length +
        ', overflow ' + v.overflowing.length + ', overlaps ' + v.overlaps.length);
      assert.deepStrictEqual(v.clipped, [], where32 + ' no text may be clipped in the ' + name);
      assert.deepStrictEqual(v.overflowing, [], where32 + ' nothing may overflow its box in the ' + name);
      assert.deepStrictEqual(v.overlaps, [], where32 + ' no two text blocks may overlap in the ' + name);
    }
  }

  // ---- reflow at a 320px-wide layout ----
  // Browser zoom enlarges the page and narrows the layout at once: 400% on a 1280px window leaves a 320px viewport.
  // The property there is not text size but reflow - the page must not be wider than the viewport, and no region may
  // need a sideways scroll, or a scroll in two directions at once, to reach its content. A region that stacks is
  // correct; a region that scrolls sideways is the defect.
  //
  // Only the regions that are rendered in this state are measured, and the ones that are not are printed rather than
  // silently counted as clean: the dock's own controls need a loaded file, the caption sample and the report preview sit
  // behind panels this page state does not open, and the offline panel only exists offline (it gets its own pass below).
  const NARROW_REQUIRED = ['card', 'sheet', 'search'];
  const reflow = (deep) => p.evaluate(({ regions, deep }) => {
    const tag = (e) => (e.id ? '#' + e.id : e.tagName.toLowerCase());
    const page = { innerWidth: window.innerWidth, scrollWidth: document.documentElement.scrollWidth, bodyScrollWidth: document.body.scrollWidth };
    const out = {};
    for (const [key, sel] of Object.entries(regions)) {
      const rootEl = document.querySelector(sel);
      if (!rootEl) { out[key] = { rendered: false, sideways: [], twoD: [] }; continue; }
      const rendered = rootEl.clientWidth > 0 && rootEl.clientHeight > 0;
      const sideways = [];
      const twoD = [];
      if (rendered) {
        for (const e of [rootEl, ...rootEl.querySelectorAll('*')]) {
          if (e.clientWidth > 0 && e.scrollWidth > e.clientWidth + 2) {
            const cs = getComputedStyle(e);
            const scrollsX = cs.overflowX === 'auto' || cs.overflowX === 'scroll';
            sideways.push(tag(e) + ' ' + e.scrollWidth + '>' + e.clientWidth + (scrollsX ? ' (scrolls sideways)' : ''));
          }
          const cs2 = getComputedStyle(e);
          const x = cs2.overflowX === 'auto' || cs2.overflowX === 'scroll';
          const y = cs2.overflowY === 'auto' || cs2.overflowY === 'scroll';
          if (x && y && e.scrollWidth > e.clientWidth + 2 && e.scrollHeight > e.clientHeight + 2) {
            twoD.push(tag(e) + ' ' + e.scrollWidth + 'x' + e.scrollHeight + '>' + e.clientWidth + 'x' + e.clientHeight);
          }
        }
      }
      out[key] = { rendered, sideways, twoD };
    }
    return { page, regions: out };
  }, { regions: REGIONS, deep });

  for (const big of [false, true]) {
    await loadAt(16, big, 320);
    const report = await reflow(false);
    const where = 'at a 320px layout' + (big ? ' with bigger text on' : '');
    const seen = Object.keys(report.regions).filter((k) => report.regions[k].rendered);
    const skipped = Object.keys(report.regions).filter((k) => !report.regions[k].rendered);
    console.log('  ' + where + ': viewport ' + report.page.innerWidth + ', document scrollWidth ' + report.page.scrollWidth +
      ', body scrollWidth ' + report.page.bodyScrollWidth + ', measured ' + seen.join('/') + ', not rendered ' + skipped.join('/'));
    assert.ok(report.page.scrollWidth <= report.page.innerWidth,
      where + ' the page itself must not be wider than the viewport (scrollWidth ' + report.page.scrollWidth + ' vs ' + report.page.innerWidth + ')');
    for (const k of NARROW_REQUIRED) {
      assert.ok(report.regions[k].rendered, 'the ' + k + ' region is not rendered ' + where + ', so the reflow pass would prove nothing about it');
    }
    for (const k of seen) {
      console.log('  ' + where + ' ' + k + ': sideways ' + report.regions[k].sideways.length + ', two-way scroll ' + report.regions[k].twoD.length);
      assert.deepStrictEqual(report.regions[k].sideways, [], where + ' nothing may need a sideways scroll in the ' + k);
      assert.deepStrictEqual(report.regions[k].twoD, [], where + ' nothing may need a scroll in two directions in the ' + k);
    }
  }

  // ---- the control: the reflow check must be able to fail ----
  // A block far wider than the viewport is dropped into the card. If the check had no teeth this would pass it; it has to
  // catch it, and the card has to read clean again once the block is removed.
  await loadAt(16, false, 320);
  const control = await p.evaluate(() => {
    const row = document.querySelector('.sec-body-in .row');
    const d = document.createElement('div');
    d.id = 'w4reflowControl';
    // a flex item shrinks to fit unless it is told not to, which is how the first version of this control failed to
    // overflow anything and passed the check it was supposed to fail
    d.style.cssText = 'width:600px;min-width:600px;flex:0 0 600px;height:10px;display:block';
    row.appendChild(d);
    const dr = d.getBoundingClientRect();
    return { rowWidth: row.scrollWidth, rowClient: row.clientWidth, rowTag: row.tagName + '.' + String(row.className),
      rowDisp: getComputedStyle(row).display, rowOv: getComputedStyle(row).overflowX, childW: Math.round(dr.width),
      childInRow: row.contains(d), pageWidth: document.documentElement.scrollWidth };
  });
  const caught = await reflow(false);
  console.log('  control: ' + JSON.stringify(control) + ', caught ' + caught.regions.card.sideways.length +
    ' overflowing box(es), card sideways list ' + JSON.stringify(caught.regions.card.sideways.slice(0, 4)));
  assert.ok(caught.regions.card.sideways.length > 0, 'the reflow check must catch a 600px block inside the card, or it would pass anything');
  await p.evaluate(() => { const d = document.getElementById('w4reflowControl'); if (d) d.remove(); });
  const afterControl = await reflow(false);
  assert.deepStrictEqual(afterControl.regions.card.sideways, [], 'the card is clean again once the control is removed');

  // ---- the offline panel, which only exists while the browser is offline ----
  await loadAt(16, false, 320);
  await p.context().setOffline(true);
  await p.waitForSelector('#offlineBanner', { state: 'visible' });
  await p.waitForTimeout(400);
  const offline = await reflow(false);
  await p.context().setOffline(false);
  console.log('  offline panel at 320: rendered ' + offline.regions.offline.rendered + ', sideways ' +
    offline.regions.offline.sideways.length + ', two-way scroll ' + offline.regions.offline.twoD.length);
  assert.ok(offline.regions.offline.rendered, 'the offline panel did not render, so measuring it would prove nothing');
  assert.deepStrictEqual(offline.regions.offline.sideways, [], 'at a 320px layout the offline panel must not need a sideways scroll');
  assert.deepStrictEqual(offline.regions.offline.twoD, [], 'at a 320px layout the offline panel must not need a scroll in two directions');

  await cdp.send('Page.setFontSizes', { fontSizes: { standard: 16, fixed: 13 } }).catch(() => {});
  console.log('PASS: the type scale follows the browser default - identical at 16px, doubled at 32px, and nothing clips, ' +
    'overflows or overlaps in any region that is rendered at that default, including the report preview and the settings ' +
    'list once the Help card is opened through its own toggle and checked to have grown to fit its body; at a 320px ' +
    'layout the page does not scroll sideways and no rendered region needs a sideways or two-way scroll; the offline ' +
    'panel, brought up by going offline, does not either');
});
