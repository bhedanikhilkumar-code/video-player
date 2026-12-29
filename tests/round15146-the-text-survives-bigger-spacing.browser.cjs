// Guard: with the WCAG 1.4.12 text-spacing overrides applied, no text is clipped and the page does not scroll sideways.
// Round 15146 (w4): the accessibility surface (14927) covers contrast, target size, 200% text, reduced motion, names,
// focus and status messages. Text spacing is the one criterion it never measured. Measured on this tree with a video open,
// the overrides grow the page from 66,861 px to 77,311 px tall and the only element whose content exceeds its box is the
// back-to-top circle, which draws its arrow with overflow: visible - nothing is cut. So this pins a clean state rather
// than fixing one, and the walk is run with a video open because that is the page a thumb is on.
// Run with: node tests/round15146-the-text-survives-bigger-spacing.browser.cjs
// GUARD-BUDGET 110
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, openSource }) => {
  const origin = await p.evaluate(() => location.origin);
  const detect = () => p.evaluate(() => {
    const clipped = [];
    let examined = 0;
    document.querySelectorAll('button, .chip, .btn, label, h1, h2, h3, span, a, li, p, td, th, div').forEach((el) => {
      const cs = getComputedStyle(el);
      if (cs.display === 'none' || cs.visibility === 'hidden' || parseFloat(cs.opacity) === 0) return;
      const own = [...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim());
      if (!own) return;
      const b = el.getBoundingClientRect();
      if (b.width < 1 || b.height < 1) return;
      examined += 1;
      // an ellipsis or a nowrap line is a deliberate cut, and overflow: visible shows the text even when it spills
      if (cs.textOverflow === 'ellipsis' || cs.whiteSpace === 'nowrap') return;
      if (cs.overflow === 'visible' && cs.overflowY === 'visible') return;
      if (el.scrollHeight > el.clientHeight + 2 || el.scrollWidth > el.clientWidth + 2) {
        clipped.push({ id: el.id || null, cls: (el.className || '').toString().split(' ')[0].slice(0, 20),
                       sh: el.scrollHeight, ch: el.clientHeight, sw: el.scrollWidth, cw: el.clientWidth,
                       overflow: cs.overflow, text: (el.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 24) });
      }
    });
    return { clipped: clipped, count: clipped.length, examined: examined,
             w: document.documentElement.scrollWidth, h: document.documentElement.scrollHeight };
  });

  await p.setViewportSize({ width: 390, height: 900 });
  await p.goto(origin + '/?cb=ts15146', { waitUntil: 'domcontentloaded', timeout: 60000 });
  await p.evaluate(() => { localStorage.removeItem('vp-resume.v1'); });
  await p.waitForTimeout(1300);
  const info = await openSource();
  assert.ok(info && info.ready >= 2, 'the source opened, so the transport and dock are on the page: ' + JSON.stringify(info));
  await p.waitForTimeout(900);

  const before = await detect();
  assert.ok(before.examined > 200, 'the walk examined the page: ' + before.examined + ' text-bearing elements');

  await p.addStyleTag({ content: '* { line-height: 1.5 !important; letter-spacing: 0.12em !important; word-spacing: 0.16em !important; } p { margin-bottom: 2em !important; }' });
  await p.waitForTimeout(600);
  const after = await detect();

  assert.ok(after.examined > 200, 'the walk still sees the page under bigger spacing: ' + after.examined);
  assert.equal(after.w, before.w, 'the page does not scroll sideways under bigger spacing: ' + after.w + ' against ' + before.w);
  assert.ok(after.h >= before.h, 'the text reflows downwards instead of being squeezed: ' + after.h + ' against ' + before.h);
  assert.equal(after.count, 0, 'no text is clipped under bigger spacing: ' + JSON.stringify(after.clipped.slice(0, 6)));

  // the case where the walk ACCEPTS is above; this is the proof it can still fail - a planted box that cannot hold its text
  await p.evaluate(() => {
    const d = document.createElement('div');
    d.id = '__spacingProbe';
    d.style.cssText = 'height:10px;width:120px;overflow:hidden';
    d.textContent = 'This sentence cannot fit inside ten pixels of height and must be reported';
    document.body.appendChild(d);
  });
  const planted = await detect();
  assert.ok(planted.count >= 1 && planted.clipped.some((c) => c.id === '__spacingProbe'),
    'a box that cannot hold its text is reported: ' + JSON.stringify(planted.clipped.slice(0, 4)));
  await p.evaluate(() => { const d = document.getElementById('__spacingProbe'); if (d) d.remove(); });
  const cleaned = await detect();
  assert.equal(cleaned.count, 0, 'and the walk is clean again once it is gone: ' + JSON.stringify(cleaned.clipped.slice(0, 4)));

  console.log('ok - the text survives the spacing overrides: ' + JSON.stringify({ examined: after.examined, tall: after.h, wide: after.w }));
});
