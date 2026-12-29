// Round 13665 (w17): the queue head never hides a queued video behind a sideways drag.
//
// Measured on the tip at f591f0c8, 200 per cent text, two videos queued: #upnext3 is a flex row with overflow-x auto and
// no visible scrollbar, 324 px wide at 390 px and 268 px at 320 px, scrollWidth 678. At 390 px "PLAYS AFTER THIS:" sat at
// x 35..271 and was visible, "queued one" at 279..491 and "queued two" at 499..709 - neither queued title visible at all.
// A person read the label and nothing after it, with no fade, no ellipsis, no count and no painted scrollbar.
const assert = require('node:assert/strict');
const VID = 'M7lc1UVf-VE';
const T1 = '\u05e9\u05dc\u05d5\u05dd \u05e2\u05d5\u05dc\u05dd \u05d6\u05d4 \u05e9\u05dd \u05e1\u05e8\u05d8 \u05d0\u05e8\u05d5\u05da \u05de\u05d0\u05d5\u05d3 \u05e9\u05e6\u05e8\u05d9\u05da \u05dc\u05d7\u05ea\u05d5\u05da \u05db\u05d0\u05df \u05d5\u05e2\u05d5\u05d3';
const T2 = '\u05e2\u05d5\u05d3 \u05e1\u05e8\u05d8 \u05d1\u05ea\u05d5\u05e8 \u05e9\u05d4\u05d5\u05d0 \u05d0\u05e8\u05d5\u05da \u05de\u05d0\u05d5\u05d3 \u05d5\u05e6\u05e8\u05d9\u05da \u05dc\u05d4\u05d9\u05db\u05e0\u05e1 \u05db\u05d0\u05df';
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await p.addInitScript(({ VID, T1, T2 }) => {
    try {
      localStorage.setItem('vp-tour.v1', '1');
      localStorage.setItem('vp-prefs.v1', '{}');
      localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [{ id: 'dQw4w9WgXcQ', title: T1 }, { id: '9bZkp7q19f0', title: T2 }] }));
    } catch (e) {}
  }, { VID, T1, T2 });
  await boot();
  await p.fill('#linkInput', 'https://www.youtube.com/watch?v=' + VID);
  await p.click('#loadBtn');
  await p.waitForFunction(() => !!document.querySelector('#frameBox iframe'), null, { timeout: 25000 }).catch((e) => { throw new Error('round13665-the-queue-head-wraps-instead-of-hiding-queued-videos: the page never opened a frame for that video within its timeout - the state this guard measures below is inside that frame, so a timeout here is the finding, not a slow box: ' + e.message); });
  await p.evaluate(() => { document.querySelectorAll('details').forEach((d) => { d.open = true; }); });
  await p.waitForTimeout(1200);
  const problems = [];
  for (const W of [390, 320]) {
    await p.setViewportSize({ width: W, height: 720 });
    await p.waitForTimeout(350);
    for (const zoom of [false, true]) {
      let style = null;
      if (zoom) { style = await p.addStyleTag({ content: 'html{font-size:32px !important}' }); await p.waitForTimeout(500); }
      const r = await p.evaluate(() => {
        const el = document.getElementById('upnext3');
        if (!el) return { err: 'no #upnext3' };
        const b = el.getBoundingClientRect();
        const cs = getComputedStyle(el);
        const items = [...el.querySelectorAll('.uq3-item')].map((it) => {
          const ib = it.getBoundingClientRect();
          return {
            t: (it.innerText || '').replace(/\s+/g, ' ').slice(0, 18),
            x: Math.round(ib.left), r: Math.round(ib.right), y: Math.round(ib.top), b: Math.round(ib.bottom),
            insideX: ib.left >= b.left - 1 && ib.right <= b.right + 1,
            insideY: ib.top >= b.top - 1 && ib.bottom <= b.bottom + 1,
          };
        });
        return {
          box: { l: Math.round(b.left), r: Math.round(b.right), w: Math.round(b.width), h: Math.round(b.height) },
          scrollW: el.scrollWidth, clientW: el.clientWidth,
          scrollH: el.scrollHeight, clientH: el.clientHeight,
          overflowX: cs.overflowX, items,
        };
      });
      if (r.err) { problems.push(W + ' px' + (zoom ? ' at 200%' : '') + ': ' + r.err); continue; }
      const tag = W + ' px' + (zoom ? ' at 200 per cent text' : ' at normal text');
      // the central assertion: no horizontal overflow at all, and every queued title inside the head in both directions
      if (r.scrollW > r.clientW + 1) problems.push(tag + ': the head scrolls sideways (' + r.scrollW + ' px of content in ' + r.clientW + ' px)');
      if (r.items.length < 2) problems.push(tag + ': ' + r.items.length + ' queued title(s) painted, not two');
      r.items.forEach((it) => {
        if (!it.insideX) problems.push(tag + ': ' + JSON.stringify(it.t) + ' sits outside the head sideways (' + it.x + '..' + it.r + ' in ' + r.box.l + '..' + r.box.r + ')');
        if (!it.insideY) problems.push(tag + ': ' + JSON.stringify(it.t) + ' sits outside the head vertically (' + it.y + '..' + it.b + ' in a ' + r.box.h + ' px tall head)');
      });
      console.log(tag + ': head ' + r.box.w + 'x' + r.box.h + ', content ' + r.scrollW + 'x' + r.scrollH + ' in ' + r.clientW + 'x' + r.clientH + ', overflow-x ' + r.overflowX + ', titles ' + r.items.map((it) => (it.insideX && it.insideY ? 'inside' : 'OUTSIDE')).join('/'));
      if (style) { await style.evaluate((el) => el.remove()); await p.waitForTimeout(300); }
    }
  }
  await p.setViewportSize({ width: 390, height: 720 });
  if (problems.length) { console.error('FAIL - the queue head hides a queued video behind a sideways drag:\n  ' + problems.join('\n  ')); process.exitCode = 1; return; }
  assert.deepEqual(errors, []);
  console.log('PASS the queue head wraps onto its own lines: no sideways scroll, and every queued title inside the head at 390 and 320 px, at normal and at 200 per cent text.');
});
