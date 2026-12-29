// Round 8455 (worker 4): the picture rows that bold their selection, measured one by one.
//
// Round 8453 changed seven rules that bold a selected chip - .chip.active plus .look-chips .chip.active,
// .flip-chip.active, .zoom-chip.active, .grid-chip.active, .rot-chip.active and .mbr-chip.active - but only the Picture
// look row was measured. This walks the rest of the picture rows in the same panel, each the same three ways: the chip
// inactive, active, and its neighbours' boxes either side. A rule that lost to something more specific would show up
// here as a weight that stayed 700, which is exactly how the first attempt at 8453 failed.
const assert = require('node:assert');
const fx = require('./vp-fixtures.cjs');

require('./round538-harness.cjs')(async ({ p }) => {
  await p.setViewportSize({ width: 390, height: 844 });
  await p.waitForTimeout(1500);
  const clip = fx.clip('sample.mp4', 5);
  await p.locator('#lpFile').setInputFiles(clip, { timeout: 60000 });
  await p.waitForFunction(() => document.getElementById('lpVideo').readyState >= 2, null, { timeout: 30000 });
  await p.waitForTimeout(1000);
  // the app unhides #controls itself when a YouTube video mounts; a local file does not, so it is opened the same way
  await p.evaluate(() => { const c = document.getElementById('controls'); if (c) c.hidden = false; });
  await p.waitForTimeout(400);

  const ROWS = ['lookRow', 'cvdRow503', 'subLook503', 'flipRow', 'rotRow', 'zoomRow', 'gridRow'];
  const probe = (rowId, plant) => p.evaluate(async (args) => {
    const [id, css] = args;
    const row = document.getElementById(id);
    if (!row) return { rowId: id, missing: true };
    const chips = [...row.querySelectorAll('button')].filter((b) => b.offsetParent);
    if (chips.length < 2) return { rowId: id, thin: chips.length };
    const target = chips.find((c) => !c.classList.contains('active') && c.getAttribute('aria-pressed') !== 'true') || chips[0];
    const boxes = () => chips.map((c) => { const r = c.getBoundingClientRect(); return { id: c.id || c.textContent.trim().slice(0, 12), x: +(r.x + scrollX).toFixed(2), y: +(r.y + scrollY).toFixed(2), w: +r.width.toFixed(2), h: +r.height.toFixed(2) }; });
    let st = null;
    if (css) { st = document.createElement('style'); st.id = 'r8455Plant'; st.textContent = css; document.head.append(st); await new Promise((r) => setTimeout(r, 80)); }
    target.classList.remove('active'); await new Promise((r) => setTimeout(r, 80));
    const off = boxes();
    target.classList.add('active'); await new Promise((r) => setTimeout(r, 80));
    const on = boxes();
    const s = getComputedStyle(target);
    const out = { rowId: id, chip: target.id || target.textContent.trim().slice(0, 12), off, on, weight: s.fontWeight, stroke: s.webkitTextStrokeWidth };
    if (st) { st.remove(); target.classList.remove('active'); }
    return out;
  }, [rowId, plant || '']);
  const moved = (r) => r.on.filter((c, i) => r.off[i] && (c.x !== r.off[i].x || c.y !== r.off[i].y || c.w !== r.off[i].w || c.h !== r.off[i].h))
    .map((c, i) => c.id + ' ' + r.off[i].w + 'x' + r.off[i].h + '@' + r.off[i].x + ' -> ' + c.w + 'x' + c.h + '@' + c.x);

  let checked = 0;
  for (const id of ROWS) {
    const r = await probe(id);
    if (r.missing) { console.log('  ' + id + ': not on the page'); continue; }
    if (r.thin !== undefined) { console.log('  ' + id + ': ' + r.thin + ' visible chips, too few to measure'); continue; }
    const self = r.off.find((c) => c.id === r.chip);
    console.log('  ' + id + ': "' + r.chip + '" ' + self.w + ' -> ' + r.on.find((c) => c.id === r.chip).w + ', weight ' + r.weight + ', stroke ' + r.stroke + ', ' + moved(r).length + ' boxes moved');
    assert.deepStrictEqual(moved(r), [], id + ': choosing a chip moves the row: ' + moved(r).join(', '));
    assert.strictEqual(r.weight, '400', id + ': the active chip is still bold (' + r.weight + '), so the rule did not apply');
    assert.ok(parseFloat(r.stroke) > 0, id + ': the active chip has no stroke (' + r.stroke + ')');
    checked++;
  }
  assert.ok(checked >= 5, 'only ' + checked + ' picture rows could be measured, so the walk is not covering the panel');

  const planted = await probe('flipRow', '.flip-chip.active{font-weight:700!important;-webkit-text-stroke:0!important}');
  const plantMoved = moved(planted);
  console.log('  plant: flipRow weight ' + planted.weight + ', ' + plantMoved.length + ' boxes moved');
  assert.ok(plantMoved.length > 0, 'the check must see a bold active chip moving its row');
  console.log('PASS: ' + checked + ' picture rows keep their boxes when a chip is chosen, the active chip is weight 400 with a stroke, and the planted bold is reported');
});
