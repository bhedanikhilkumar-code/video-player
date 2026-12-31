// Round 8453 (worker 4): choosing a chip must not move it or its neighbours, in any row that uses .chip.active.
//
// .chip.active carried the selection with font-weight:700, and a bold label is wider than a plain one, so every row
// that switches a chip on grew that chip and slid the ones after it - 5.05px on the Picture look row. The weight is now
// faked with a 0.6px stroke of the text colour, which darkens the glyphs without changing their advance width. The test
// asserts the widths and the neighbours, and it asserts the rule actually applied (weight 400 and a real stroke), so a
// rule that silently loses to something more specific fails here instead of passing on numbers it never changed.
const assert = require('node:assert');
const fx = require('./vp-fixtures.cjs');

require('./round538-harness.cjs')(async ({ p }) => {
  await p.setViewportSize({ width: 390, height: 844 });
  await p.waitForTimeout(1500);
  const clip = fx.clip('sample.mp4', 5);
  await p.locator('#lpFile').setInputFiles(clip, { timeout: 60000 });
  await p.waitForFunction(() => document.getElementById('lpVideo').readyState >= 2, null, { timeout: 30000 });
  await p.waitForTimeout(1000);
  // #controls is the YouTube player's control card: the app unhides it itself when a YouTube video mounts
  // (app-1, the showPlayer path that sets controls.hidden = false). A local file does not, so the panel is opened the
  // way the app opens it, and the lane note says so.
  await p.evaluate(() => { const c = document.getElementById('controls'); if (c) c.hidden = false; });
  await p.waitForTimeout(400);

  // three rows that switch chips on with the shared class, the Picture look row first
  const rows = await p.evaluate(() => {
    const out = [];
    const seen = new Set();
    const add = (row) => { if (!row || seen.has(row) || row.querySelectorAll('.chip').length < 2) return; seen.add(row); out.push(row.id || ('row-' + out.length)); };
    add(document.getElementById('lookRow'));
    for (const el of document.querySelectorAll('.chip.active, .chip')) {
      const row = el.parentElement;
      if (row && row.querySelectorAll('.chip').length >= 2) add(row);
      if (out.length >= 6) break;
    }
    return out;
  });
  assert.ok(rows.length >= 3, 'the collector found ' + rows.length + ' chip rows, so it is looking at the page');

  // one chip, off then on, with every box in its row measured in page coordinates both times
  const probe = (rowId, plant) => p.evaluate(async (args) => {
    const [id, css] = args;
    const row = document.getElementById(id) || [...document.querySelectorAll('.row, .look-row, .pct-row')].find((r) => r.querySelectorAll('.chip').length >= 2);
    const chips = [...row.querySelectorAll('.chip')];
    const target = chips.find((c) => !c.classList.contains('active')) || chips[0];
    const boxes = () => chips.map((c) => { const r = c.getBoundingClientRect(); return { id: c.id || c.textContent.trim().slice(0, 10), x: +(r.x + scrollX).toFixed(2), y: +(r.y + scrollY).toFixed(2), w: +r.width.toFixed(2), h: +r.height.toFixed(2) }; });
    let st = null;
    if (css) { st = document.createElement('style'); st.id = 'r8453Plant'; st.textContent = css; document.head.append(st); await new Promise((r) => setTimeout(r, 80)); }
    target.classList.remove('active');
    await new Promise((r) => setTimeout(r, 80));
    const off = boxes();
    target.classList.add('active');
    await new Promise((r) => setTimeout(r, 80));
    const on = boxes();
    const s = getComputedStyle(target);
    const out = { rowId: id, chip: target.id || target.textContent.trim().slice(0, 10), off, on,
      weight: s.fontWeight, stroke: s.webkitTextStrokeWidth, strokeColor: s.webkitTextStrokeColor };
    if (st) { st.remove(); target.classList.remove('active'); }
    return out;
  }, [rowId, plant || '']);

  const moved = (r) => r.on.filter((c, i) => r.off[i] && (c.x !== r.off[i].x || c.y !== r.off[i].y || c.w !== r.off[i].w || c.h !== r.off[i].h))
    .map((c, i) => c.id + ' ' + r.off[i].w + 'x' + r.off[i].h + '@' + r.off[i].x + ' -> ' + c.w + 'x' + c.h + '@' + c.x);

  let checked = 0;
  for (const id of rows.slice(0, 3)) {
    const r = await probe(id);
    console.log('  ' + r.rowId + ': "' + r.chip + '" off ' + r.off.find((c) => c.id === r.chip).w + ' -> on ' + r.on.find((c) => c.id === r.chip).w
      + ', weight ' + r.weight + ', stroke ' + r.stroke + ', ' + moved(r).length + ' boxes moved');
    // the movement is asserted first so the red run on unpatched code reports the defect itself, not the missing rule
    assert.deepStrictEqual(moved(r), [], r.rowId + ': choosing a chip moves the row: ' + moved(r).join(', '));
    assert.strictEqual(r.weight, '400', r.rowId + ': the active chip is still bold (' + r.weight + '), so the rule did not apply');
    assert.ok(parseFloat(r.stroke) > 0, r.rowId + ': the active chip has no stroke (' + r.stroke + '), so the weight is not faked');
    checked++;
  }

  // the plant: the old bold put back must be reported, or the walk proves nothing
  const planted = await probe(rows[0], '.chip.active{font-weight:700!important;-webkit-text-stroke:0!important}');
  const plantMoved = moved(planted);
  console.log('  plant: weight ' + planted.weight + ', ' + plantMoved.length + ' boxes moved');
  assert.ok(plantMoved.length > 0, 'the check must see a bold active chip moving the row');
  console.log('PASS: choosing a chip moves no box in ' + checked + ' chip rows, the active chip is weight 400 with a real stroke, and the old bold is still reported');
});
