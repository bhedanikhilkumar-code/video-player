// Round 10770 (w12, timers lane): the card's countdown reads as a number first.
//
// The card's line was one flat run at one size - "Pauses in 0:59 (06:29 AM)" - so the number a person checks read no
// louder than the words around it, and the clock time sat at the same weight as the countdown itself. Measured on the
// tip with a one-minute timer armed and the panel open: the label 355x21, the whole run 165px at one size, no spans.
// After: the label 355x24, the number 16.1px/700 tabular at 32.22px wide and holding that width from one second to the
// next, the clock time 12.04px at 0.62, the whole run 160.34px - a touch narrower than before, not wider.
//
// This guard holds the hierarchy and the thing the hierarchy must not cost: the pill. The pill mirrors the label as flat
// text, so its own run is untouched and its box is the one rounds 3380, 8713 and 9105 already hold. The pill was tried
// first with the same spans and failed 3380 - three lines at 320px - which is why the hierarchy lives in the card.
const assert = require('node:assert/strict');
require('./round445-harness.cjs')(async ({ p, boot }) => {
  const read = () => p.evaluate(() => {
    const l = document.getElementById('sleepLabel');
    const cs = getComputedStyle(l);
    const num = l.querySelector('.sp-num'), sub = l.querySelector('.sp-sub');
    const st = (e) => { if (!e) return null; const c = getComputedStyle(e); const r = e.getBoundingClientRect(); return { size: parseFloat(c.fontSize), weight: c.fontWeight, fvn: c.fontVariantNumeric, op: parseFloat(c.opacity), w: Math.round(r.width * 100) / 100 }; };
    const pill = document.getElementById('sleepPill');
    const pr = pill.getBoundingClientRect();
    return { text: (l.textContent || '').trim(), base: parseFloat(cs.fontSize), num: st(num), sub: st(sub), pill: [Math.round(pr.width), Math.round(pr.height)], pillSpans: pill.querySelectorAll('.sp-num,.sp-sub').length };
  });

  await boot();
  await p.evaluate(() => { const c = document.getElementById('controls'); if (c) c.hidden = false; });
  await p.evaluate(() => { const m = document.getElementById('sleepMinutes'); if (m) m.value = '1'; const b = document.getElementById('sleepStart'); if (b) b.click(); });
  await p.waitForTimeout(600);

  const a = await read();
  assert.match(a.text, /Pauses in \d+:\d\d/, 'the line still says how long is left: ' + a.text);
  assert.ok(a.num, 'the number is its own run: ' + JSON.stringify(a.num));
  assert.ok(a.num.size > a.base, 'the number is larger than the words around it (' + a.num.size + ' vs ' + a.base + ')');
  assert.equal(a.num.weight, '700', 'and it carries the weight (' + a.num.weight + ')');
  assert.equal(a.num.fvn, 'tabular-nums', 'and the tabular figures, so it holds its width while it counts (' + a.num.fvn + ')');
  assert.ok(a.sub && a.sub.op < 0.8, 'the clock time steps back (' + JSON.stringify(a.sub) + ')');
  assert.ok(a.sub.size < a.base, 'and is smaller than the words around it (' + a.sub.size + ' vs ' + a.base + ')');

  const w1 = a.num.w;
  await p.waitForTimeout(1200);
  const b = await read();
  assert.equal(b.num.w, w1, 'the number holds its width from one second to the next (' + w1 + ' then ' + b.num.w + ')');

  assert.equal(b.pillSpans, 0, 'the pill keeps its flat mirror: ' + b.pillSpans + ' span(s)');
  assert.deepEqual(b.pill, a.pill, 'the pill box is unchanged by the card reading differently: ' + JSON.stringify(a.pill) + ' then ' + JSON.stringify(b.pill));

  console.log('PASS the card countdown reads number-first (' + a.num.size + 'px/700 vs ' + a.base + 'px) and the pill is untouched (' + b.pill.join('x') + ')');
});
