// Round 13673 (w17): all five rating chips stay on their row and can be tapped at 200 per cent text.
//
// Measured on the tip at 7ea3f140, 200 per cent text, a long Hebrew name on the video: the row's box was 290 px wide at
// 390 px and 234 px at 320 px, the five chips 59 px each and 28 px type, so they ran to x 370 and 363 - past the row and
// past the card. At 390 the fifth chip's centre hit-tested to details#rateBacklogCard (the tap went to the card behind it);
// at 320 its centre was at x 333, past the page's own 320 px, and hit-tested to nothing. A person could not give a five.
const assert = require('node:assert/strict');
const H = '\u05e9\u05dc\u05d5\u05dd \u05e2\u05d5\u05dc\u05dd \u05d6\u05d4 \u05e9\u05dd \u05e1\u05e8\u05d8 \u05d0\u05e8\u05d5\u05da \u05de\u05d0\u05d5\u05d3 \u05e9\u05e6\u05e8\u05d9\u05da \u05dc\u05d7\u05ea\u05d5\u05da \u05db\u05d0\u05df \u05d5\u05e2\u05d5\u05d3 \u05de\u05dc\u05d9\u05dd';
const VID = 'M7lc1UVf-VE';
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await p.addInitScript(({ H }) => {
    try {
      const now = Date.now();
      localStorage.setItem('vp-tour.v1', '1'); localStorage.setItem('vp-prefs.v1', '{}');
      localStorage.setItem('vp-library.v1', JSON.stringify({ hist: [{ id: 'dQw4w9WgXcQ', title: H, ts: now - 60000, t: 30, dur: 200, done: true }] }));
    } catch (e) {}
  }, { H });
  await boot();
  await p.fill('#linkInput', 'https://www.youtube.com/watch?v=' + VID);
  await p.click('#loadBtn');
  await p.waitForFunction(() => !!document.querySelector('#frameBox iframe'), null, { timeout: 25000 }).catch((e) => { throw new Error('round13673-all-five-rating-chips-stay-on-their-row-at-large-text: the page never opened a frame for that video within its timeout - the state this guard measures below is inside that frame, so a timeout here is the finding, not a slow box: ' + e.message); });
  await p.evaluate(() => {
    document.querySelectorAll('details').forEach((d) => { d.open = true; });
    const card = document.getElementById('rateBacklogCard');
    if (card) { card.open = true; card.dispatchEvent(new Event('toggle')); }
  });
  // a toast can sit over the card for a few seconds after it paints; wait it out rather than fight it, or a hit test on
  // the chips measures the toast
  await p.waitForTimeout(4000);
  const problems = [];
  for (const W of [390, 320]) {
    await p.setViewportSize({ width: W, height: 720 });
    await p.waitForTimeout(350);
    for (const zoom of [false, true]) {
      let style = null;
      if (zoom) { style = await p.addStyleTag({ content: 'html{font-size:32px !important}' }); await p.waitForTimeout(500); }
      // a toast sits over the card while it is up, and a tap on the chip underneath would land on the toast's close
      // button - dismiss it the way a person would, then measure
      await p.evaluate(() => { document.querySelectorAll('[id^="vpToastClose"]').forEach((b) => b.click()); });
      await p.waitForTimeout(350);
      const r = await p.evaluate(() => {
        const card = document.getElementById('rateBacklogCard');
        const li = card ? [...card.querySelectorAll('li')].find((x) => x.querySelector('button.chip')) : null;
        if (!li) return { err: 'no rating row painted' };
        // put the row in the lower half of the viewport: the player is sticky at the top, and a hit test taken under it
        // measures the player, not the row
        li.scrollIntoView({ block: 'center' });
        const lb = li.getBoundingClientRect();
        const chips = [...li.querySelectorAll('button.chip')];
        // the row is the span the chips sit in, not the li that holds the name too
        const rb = chips.length ? chips[0].parentElement.getBoundingClientRect() : lb;
        return {
          row: { x: Math.round(lb.left), r: Math.round(lb.right), w: Math.round(lb.width), t: Math.round(lb.top), b: Math.round(lb.bottom) },
          chips: chips.map((b) => {
            const bb = b.getBoundingClientRect();
            const cx = Math.round(bb.left + bb.width / 2), cy = Math.round(bb.top + bb.height / 2);
            const stack = document.elementsFromPoint(cx, cy);
            const at = stack.length ? stack[0] : null;
            return { t: (b.textContent || '').slice(0, 3), x: Math.round(bb.left), r: Math.round(bb.right),
              w: Math.round(bb.width), h: Math.round(bb.height),
              inRow: bb.left >= rb.left - 1 && bb.right <= rb.right + 1,
              inRowY: bb.top >= rb.top - 1 && bb.bottom <= rb.bottom + 1,
              inPage: bb.right <= window.innerWidth + 1,
              // the chip counts as reachable when it is in the hit stack: something transparent may sit above it, but
              // nothing opaque does
              tap: stack.some((e) => e === b || b.contains(e)),
              got: at ? (at.tagName.toLowerCase() + (at.id ? '#' + at.id : '') + (typeof at.className === 'string' && at.className ? '.' + at.className.trim().split(/\s+/)[0] : '')) : 'nothing' };
          }),
        };
      });
      if (r.err) { problems.push(W + ' px' + (zoom ? ' at 200%' : '') + ': ' + r.err); if (style) await style.evaluate((el) => el.remove()); continue; }
      const tag = W + ' px' + (zoom ? ' at 200 per cent text' : ' at normal text');
      if (r.chips.length !== 5) problems.push(tag + ': ' + r.chips.length + ' rating chip(s) painted, not five');
      r.chips.forEach((c) => {
        if (!c.inRowY) problems.push(tag + ': ' + JSON.stringify(c.t) + ' is clipped out of its row vertically (' + c.h + ' px tall)');
        if (!c.inRow) problems.push(tag + ': ' + JSON.stringify(c.t) + ' is outside the row (' + c.x + '..' + c.r + ' in ' + r.row.x + '..' + r.row.r + ')');
        if (!c.inPage) problems.push(tag + ': ' + JSON.stringify(c.t) + ' is off the page (' + c.r + ' past ' + 'the width)');
        if (!c.tap) problems.push(tag + ': ' + JSON.stringify(c.t) + ' cannot be tapped - the tap lands on something else');
        if (c.w < 44 || c.h < 44) problems.push(tag + ': ' + JSON.stringify(c.t) + ' is ' + c.w + 'x' + c.h + ', under the 44 px target');
      });
      console.log(tag + ': row ' + r.row.w + ' px, chips ' + r.chips.map((c) => c.t + ' ' + c.w + 'x' + c.h + (c.inRow ? '' : ' OUTSIDE') + (c.tap ? '' : ' NO-TAP(' + c.got + ')')).join(' | '));
      if (style) { await style.evaluate((el) => el.remove()); await p.waitForTimeout(300); }
    }
  }
  await p.setViewportSize({ width: 390, height: 720 });
  if (problems.length) { console.error('FAIL - the rating row loses a rating at large text:\n  ' + problems.join('\n  ')); process.exitCode = 1; return; }
  assert.deepEqual(errors, []);
  console.log('PASS all five rating chips sit inside their row and can be tapped at 390 and 320 px, at normal and at 200 per cent text, each at least 44 px.');
});
