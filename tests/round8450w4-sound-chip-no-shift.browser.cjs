// Round 8450 (worker 4): pressing a chip in Compare soundtracks must not move it or its neighbours.
//
// The card writes its own pressed style: a 2px accent border and bold text on the chip that is switched on. The chip
// is auto-sized inside a wrapping row, so both of those grow the box - the pressed chip got wider and everything after
// it slid along the row, on every press. The page's own switched-on pattern (.chip.active) keeps its 1px border and
// draws the second pixel with an inset ring, which is the same look with no change to the box.
const assert = require('node:assert');
const fx = require('./vp-fixtures.cjs');

require('./round538-harness.cjs')(async ({ p }) => {
  await p.setViewportSize({ width: 390, height: 844 });
  await p.waitForTimeout(1500);
  const clip = fx.clip('sample.mp4', 5);
  await p.locator('#lpFile').setInputFiles(clip, { timeout: 60000 });
  await p.locator('#lcFile445').setInputFiles(clip, { timeout: 60000 });
  await p.waitForFunction(() => { const a = document.getElementById('lpVideo'), b = document.getElementById('lcVideo445'); return a.readyState >= 2 && b.readyState >= 2 && !a.seeking && !b.seeking; }, null, { timeout: 30000 });
  // the card sits inside Compare two device videos, which is its own closed details: a closed parent renders nothing,
  // and a click on an unrendered chip waits forever. Open the whole chain, then prove the chip is really on screen.
  await p.evaluate(() => { let el = document.getElementById('soundCompare448'); while (el) { if (el.tagName === 'DETAILS') el.open = true; el = el.parentElement; } });
  await p.waitForTimeout(600);
  assert.ok(await p.locator('#acMain448').isVisible(), 'the chip has to be on screen before its box means anything');

  // every chip in the card, plus the row they sit in, in the same shape before and after the press
  const boxes = () => p.evaluate(() => {
    const card = document.getElementById('soundCompare448');
    // page coordinates, not viewport ones: clicking scrolls the chip into view, and a viewport y would report that
    // scroll as the chip having moved - the instrument inventing the change it was measuring.
    const chips = [...card.querySelectorAll('button')].map((b) => {
      const r = b.getBoundingClientRect(), s = getComputedStyle(b);
      return { id: b.id, x: +(r.x + scrollX).toFixed(2), y: +(r.y + scrollY).toFixed(2), w: +r.width.toFixed(2), h: +r.height.toFixed(2),
        pressed: b.getAttribute('aria-pressed'), border: s.borderTopColor, bg: s.backgroundColor, shadow: s.boxShadow };
    });
    const row = card.querySelector('.row').getBoundingClientRect();
    return { chips, row: { w: +row.width.toFixed(2), h: +row.height.toFixed(2) } };
  });
  const moved = (a, b) => a.chips.filter((c, i) => b.chips[i] && (c.x !== b.chips[i].x || c.y !== b.chips[i].y || c.w !== b.chips[i].w || c.h !== b.chips[i].h))
    .map((c, i) => c.id + ' ' + c.w + 'x' + c.h + '@' + c.x + ' -> ' + b.chips.find((d) => d.id === c.id).w + 'x' + b.chips.find((d) => d.id === c.id).h + '@' + b.chips.find((d) => d.id === c.id).x);

  const before = await boxes();
  assert.ok(before.chips.length >= 3, 'the collector found ' + before.chips.length + ' chips, so it is looking at the card');
  await p.click('#acMain448');
  await p.waitForTimeout(400);
  const after = await boxes();

  const main = after.chips.find((c) => c.id === 'acMain448');
  assert.strictEqual(main.pressed, 'true', 'the press has to land before the boxes mean anything');
  assert.deepStrictEqual(moved(before, after), [], 'pressing a chip moves the row: ' + moved(before, after).join(', '));
  assert.deepStrictEqual(after.row, before.row, 'the row changed size on a press: ' + JSON.stringify(before.row) + ' -> ' + JSON.stringify(after.row));

  // and the pressed chip still reads as pressed without growing: an accent border, and a second pixel drawn inside
  const plain = after.chips.find((c) => c.id !== 'acMain448');
  assert.notStrictEqual(main.border, plain.border, 'the pressed chip has to look different from the others (border ' + main.border + ')');
  const ring = /inset/.test(main.shadow) || main.bg !== plain.bg;
  assert.ok(ring, 'the pressed chip needs a fill or an inset ring, not only a colour change (shadow ' + main.shadow + ')');

  // the plant: the style this round removed, put back for one measurement. If the check cannot see this, it cannot see
  // the defect it was written for.
  const planted = await p.evaluate(async () => {
    const st = document.createElement('style');
    st.id = 'r8450Plant';
    st.textContent = '#soundCompare448 button[aria-pressed="true"]{border:2px solid #f00;font-weight:700}';
    document.head.append(st);
    document.getElementById('acMain448').setAttribute('aria-pressed', 'false');
    await new Promise((r) => setTimeout(r, 60));
    const a = [...document.querySelectorAll('#soundCompare448 button')].map((b) => { const r = b.getBoundingClientRect(); return b.id + ':' + r.width.toFixed(2); });
    document.getElementById('acMain448').setAttribute('aria-pressed', 'true');
    await new Promise((r) => setTimeout(r, 60));
    const b = [...document.querySelectorAll('#soundCompare448 button')].map((q) => { const r = q.getBoundingClientRect(); return q.id + ':' + r.width.toFixed(2); });
    st.remove();
    document.getElementById('acMain448').setAttribute('aria-pressed', 'false');
    return a.join(' ') + ' -> ' + b.join(' ');
  });
  const width = (side) => Number((side.match(/acMain448:([\d.]+)/) || [])[1]);
  const [sideA, sideB] = planted.split(' -> ');
  assert.ok(width(sideB) > width(sideA), 'the check must see a chip that grows on a press, and the planted one has to grow: ' + planted);
  console.log('  plant: ' + planted);
  console.log('PASS: pressing a chip in Compare soundtracks moves no chip and does not resize the row, and a chip that grows on a press is still reported');
});
