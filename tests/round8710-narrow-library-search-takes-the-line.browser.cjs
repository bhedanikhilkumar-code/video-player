// Round 8710: at 200% zoom the library search row is 108px wide and held the field beside the voice button in a
// nowrap row, so the field got 56px - about three characters - while its "Search your videos" placeholder needs
// 137px. Below 200px the row wraps and the field takes the whole line: 56 -> 108px, with the mic on the line
// below, both still 44 tall and 16px so iOS does not zoom. The placeholder is still longer than the screen at
// this width; that is the physical limit at 200% zoom, not a defect, and the field is usable for a short query.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({p,c,errors}) => {
  const cdp = await c.newCDPSession(p);
  await cdp.send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 });
  const read = () => p.evaluate(() => {
    const el = document.getElementById('libSearch'); if (!el) return { missing: true };
    el.scrollIntoView({ block: 'center' });
    const row = el.parentElement; const rr = row.getBoundingClientRect();
    const b = el.getBoundingClientRect(); const mic = document.getElementById('vsMic');
    const mb = mic ? mic.getBoundingClientRect() : null;
    const cs = getComputedStyle(el);
    const cv = document.createElement('canvas').getContext('2d'); cv.font = cs.fontSize + ' ' + cs.fontFamily;
    return { vw: innerWidth, row: { w: Math.round(rr.width), wrap: getComputedStyle(row).flexWrap },
      field: { w: el.offsetWidth, h: el.offsetHeight, l: Math.round(b.left), r: Math.round(b.right), fs: cs.fontSize,
        ph: el.getAttribute('placeholder') || '', phWidth: Math.round(cv.measureText(el.getAttribute('placeholder') || '').width) },
      mic: mb ? { w: mic.offsetWidth, h: mic.offsetHeight, top: Math.round(mb.top) } : null,
      micBelow: mb ? mb.top >= b.bottom - 0.5 : null };
  });
  const rows = [];
  // the narrow stage: the field takes the whole line
  await p.setViewportSize({ width: 160, height: 284 });
  await p.reload();
  await p.waitForFunction(() => window.__vpMainOk325);
  await p.evaluate(() => { document.querySelectorAll('section.sec-collapsed .sec-toggle').forEach(b => b.click()); document.querySelectorAll('details:not([open]) > summary').forEach(s => s.click()); });
  await p.waitForTimeout(900);
  const narrow = await read();
  assert.ok(!narrow.missing, 'the library search is on the page');
  assert.equal(narrow.row.wrap, 'wrap', 'at 160 the search row wraps (' + narrow.row.wrap + ')');
  assert.ok(narrow.field.w >= narrow.row.w - 1, 'at 160 the field takes the whole row (' + narrow.field.w + ' of ' + narrow.row.w + ')');
  assert.ok(narrow.field.w >= 100, 'at 160 the field is wide enough to type in (' + narrow.field.w + 'px, was 56)');
  assert.ok(narrow.field.h >= 44, 'at 160 the field still clears 44px (' + narrow.field.h + ')');
  assert.equal(narrow.field.fs, '16px', 'at 160 the field keeps its 16px font (' + narrow.field.fs + ')');
  assert.ok(narrow.mic && narrow.micBelow, 'at 160 the voice button moves to the line below the field');
  assert.ok(narrow.mic.w >= 44 && narrow.mic.h >= 44, 'at 160 the voice button still clears 44px both ways (' + narrow.mic.w + 'x' + narrow.mic.h + ')');
  rows.push('160x284: field ' + narrow.field.w + 'x' + narrow.field.h + ' in a ' + narrow.row.w + 'px row (wrap), mic ' + narrow.mic.w + 'x' + narrow.mic.h + ' below, placeholder needs ' + narrow.field.phWidth + 'px and is clipped at this width by necessity');
  // and the wider sizes keep the field beside the mic on one line
  for (const [w, h] of [[320, 568], [390, 844]]) {
    await p.setViewportSize({ width: w, height: h });
    await p.reload();
    await p.waitForFunction(() => window.__vpMainOk325);
    await p.evaluate(() => { document.querySelectorAll('section.sec-collapsed .sec-toggle').forEach(b => b.click()); document.querySelectorAll('details:not([open]) > summary').forEach(s => s.click()); });
    await p.waitForTimeout(900);
    const m = await read();
    assert.equal(m.row.wrap, 'nowrap', w + 'x' + h + ': the row stays on one line (' + m.row.wrap + ')');
    assert.ok(m.field.w > 150, w + 'x' + h + ': the field keeps its room (' + m.field.w + 'px)');
    assert.ok(m.field.w < m.row.w, w + 'x' + h + ': and shares the row with the mic (' + m.field.w + ' of ' + m.row.w + ')');
    assert.ok(m.field.h >= 44 && m.field.fs === '16px', w + 'x' + h + ': 44 tall and 16px (' + m.field.w + 'x' + m.field.h + ', ' + m.field.fs + ')');
    rows.push(w + 'x' + h + ': field ' + m.field.w + 'x' + m.field.h + ' beside the mic on one line (' + m.row.w + 'px row)');
  }
  assert.deepEqual((errors || []).filter(e => /error/i.test(String(e))), [], 'no page errors');
  console.log('PASS the narrow library search takes the whole line\n  ' + rows.join('\n  '));
});
