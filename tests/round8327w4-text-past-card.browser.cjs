// Round 8327 (worker 4): text that runs past the box that clips it, at a 160px viewport (200% text zoom).
//
// The scan walks each element that paints its own text up to its nearest clipping ancestor and compares the painted
// text rects (a Range over the contents, not scrollWidth - an anonymous flex item reports a box wider than every line
// it paints) with that ancestor's content edge. Deliberate horizontal scrollers are skipped: their children live in
// scroll space by design (the header nav, the feature band and the dock are ruled scrollers).
//
// Before this round the scan found 24 offenders in four causes: fixed-width labels in narrow flex rows (#wpDays .wp-d
// 96px, #weaveCard .wv-r 118px in 65-74px rows), flex children with min-width:auto (#mediaQueueSkipLabel349 21px,
// label.dl-chk span 8px, #acMore 12px), one word wider than its box (#dlHeading 11px, #liveWipe448 h4 3px, h1 28px
// because the header's title div could not shrink), and grids with more columns than the card (.ar-b 134px of columns
// in 74px, pushing its "0" cells 43px out).
//
// Two measurement notes, both learned the hard way in this round and worth keeping next to the assertions:
// - `overflow-wrap: break-word` measures as no change on an element that is a flex container. Its text sits in an
//   anonymous flex item, break-word leaves that item's min-content alone, so the item never shrinks below the word and
//   the paint still overflows. `anywhere` is the value that lowers min-content. #dlHeading was exactly that case:
//   break-word, no change; anywhere, fixed.
// - A rule at ID specificity beats a class-level or element-heavy override no matter how many elements are stacked in
//   the selector (#aroundCard .ar-b is (1,1,0); html body .ar-b is (0,1,3) and loses). Two rules below carry an id or
//   !important for that reason and the CSS comment names the rule each one is overriding.
//
// No exclusions. This sweep used to exclude #sleepPillOff (4px past the body edge inside the floating sleep pill, whose
// anchor worker 8 owned at the time) and named it in the run line instead of asserting it. Worker 8 fixed that row in
// #1513 - below 200px the pill takes the screen width and wraps, 144x93, with its buttons inside the viewport - so the
// exclusion is gone and the pill is swept like everything else. Dropping the exclusion is not evidence the class was
// covered; it means the one known-bad row is now expected to pass.
const assert = require('node:assert');

require('./round538-harness.cjs')(async ({ p }) => {
  await p.setViewportSize({ width: 160, height: 800 });
  await p.evaluate(() => { localStorage.clear(); localStorage.setItem('vp-tour.v1', '1'); localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true })); });
  await p.goto('http://localhost:8538/?cb=r8327', { waitUntil: 'domcontentloaded' });
  await p.waitForFunction(() => window.__vpMainOk325);
  await p.waitForTimeout(2000);
  await p.evaluate(() => { document.querySelectorAll('details').forEach((d) => { d.open = true; }); document.querySelectorAll('.sec-collapsed').forEach((s) => s.classList.remove('sec-collapsed')); });
  await p.waitForTimeout(700);

  const r = await p.evaluate(() => {
    const nm = (n) => n ? n.tagName.toLowerCase() + (n.id ? '#' + n.id : '') + (n.className && typeof n.className === 'string' ? '.' + String(n.className).trim().split(/\s+/)[0] : '') : 'none';
    const clipInfo = (e) => { let n = e.parentElement; while (n) { const s = getComputedStyle(n); if (s.overflowX !== 'visible') { const b = n.getBoundingClientRect(); return { el: nm(n), ox: s.overflowX, right: b.right - (parseFloat(s.paddingRight) || 0) }; } n = n.parentElement; } return { el: 'viewport', ox: 'visible', right: document.documentElement.clientWidth }; };
    let scanned = 0;
    const out = [];
    for (const e of Array.from(document.querySelectorAll('body *'))) {
      if (!e.getClientRects().length) continue;
      if (/^(SCRIPT|STYLE|SELECT|OPTION|TEXTAREA|INPUT|VIDEO|CANVAS|SVG|svg|PATH)$/.test(e.tagName)) continue;
      if (!Array.from(e.childNodes).some((n) => n.nodeType === 3 && n.textContent.trim())) continue;
      const ci = clipInfo(e);
      if (ci.ox === 'auto' || ci.ox === 'scroll') continue;
      scanned++;
      const b = e.getBoundingClientRect();
      const rg = document.createRange(); rg.selectNodeContents(e);
      const rects = Array.from(rg.getClientRects()).filter((x) => x.width > 0.5);
      const textRight = rects.length ? Math.max(...rects.map((x) => x.right)) : b.right;
      const over = Math.round(Math.max(b.right, textRight) - ci.right);
      if (over > 1) out.push({ el: nm(e), over, txt: (e.textContent || '').trim().slice(0, 26) });
    }
    return { scanned, out };
  });

  assert.ok(r.scanned > 400, 'expected a wide scan, scanned only ' + r.scanned);
  assert.deepStrictEqual(r.out.map((x) => x.el + ' +' + x.over + 'px "' + x.txt + '"'), [], 'text running past its clipping box at 160px');

  console.log('PASS round8327: ' + r.scanned + ' text elements scanned at 160px, none past its clipping box, no exclusions');
  process.exit(0);
}).catch((e) => { console.error(e); process.exit(1); });
