// GUARD-BUDGET: 205 s - measured 57.4 s alone at e822db633 on 2026-12-23, green, against the 60 s default a Raised to 205 s on 2026-12-27 (Round 14803, worker 8): the pool factor measured on one box is 3.3x at three browser guards and 7.9x at six (round8751: 16 s alone, 53 s three-way, 127 s six-way), so a budget under that multiple of a guard's own solo time fails in any pool.
// browser guard inherits. The room above the measurement is for the loaded run a landing's sample gives it.
// Round 13435 (worker 8): in car mode at 200% browser text the "0" of "−10" and "+10" painted 20.7 px outside its own
// button and 12.6 px inside the neighbouring one - a person aiming at play could hit back-10. The button was squeezed to
// 60.9 px by the flex row while its label was 44 px of rem text, so the label outgrew the box and the box had no floor
// under its content. The row already wraps; the buttons now keep their content width (flex-shrink 0, basis auto).
// Red on the base: the last glyph of car-back ends at r174.6 while its own box ends at r153.9 and car-play starts at l162.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, c, errors }) => {
  const cdp = await c.newCDPSession(p);

  const openCar = async () => {
    await p.evaluate(() => { const e = document.getElementById('carBtn287'); if (e) e.scrollIntoView({ block: 'center' }); });
    await p.waitForTimeout(300);
    const pt = await p.evaluate(() => { const e = document.getElementById('carBtn287'); const r = e.getBoundingClientRect(); return { x: Math.round(r.left + r.width / 2), y: Math.round(r.top + r.height / 2) }; });
    await p.mouse.move(pt.x, pt.y); await p.mouse.down(); await p.mouse.up();
    await p.waitForTimeout(900);
  };

  const read = () => p.evaluate(() => {
    const ov = document.getElementById('vpCar287');
    if (!ov) return { open: false };
    const controls = [];
    ov.querySelectorAll('button, input[type=range]').forEach((el) => {
      const b = el.getBoundingClientRect();
      if (b.width <= 0 || b.height <= 0) return;
      const glyphs = [];
      const walk = (node) => {
        for (const n of node.childNodes) {
          if (n.nodeType === 3) {
            for (let i = 0; i < n.nodeValue.length; i++) {
              if (!n.nodeValue[i].trim()) continue;
              const rg = document.createRange(); rg.setStart(n, i); rg.setEnd(n, i + 1);
              const r = rg.getBoundingClientRect();
              glyphs.push({ ch: n.nodeValue[i], l: r.left, r: r.right, t: r.top, b: r.bottom });
            }
          } else if (n.nodeType === 1) walk(n);
        }
      };
      walk(el);
      let worst = 0, side = '';
      for (const g of glyphs) {
        const s = Math.max(b.left - g.l, g.r - b.right, b.top - g.t, g.b - b.bottom);
        if (s > worst) { worst = s; side = (g.r - b.right === s ? 'right' : g.b - b.bottom === s ? 'bottom' : g.l < b.left ? 'left' : 'top'); }
      }
      controls.push({ id: (el.id || el.className || el.type).toString().slice(0, 24), text: (el.textContent || '').trim().slice(0, 8),
        l: Math.round(b.left * 10) / 10, r: Math.round(b.right * 10) / 10, t: Math.round(b.top * 10) / 10, b: Math.round(b.bottom * 10) / 10,
        w: Math.round(b.width * 10) / 10, h: Math.round(b.height * 10) / 10,
        glyphSpill: Math.round(worst * 10) / 10, side });
    });
    const overlaps = [];
    for (let i = 0; i < controls.length; i++) for (let j = i + 1; j < controls.length; j++) {
      const a = controls[i], b = controls[j];
      const ox = Math.min(a.r, b.r) - Math.max(a.l, b.l), oy = Math.min(a.b, b.b) - Math.max(a.t, b.t);
      if (ox > 0.5 && oy > 0.5) overlaps.push(a.id + ' x ' + b.id + ' (' + Math.round(ox) + 'x' + Math.round(oy) + ')');
    }
    const ex = ov.querySelector('.car-exit'); const exr = ex ? ex.getBoundingClientRect() : null;
    const row = ov.querySelector('.car-row');
    return { open: true, docFs: parseFloat(getComputedStyle(document.documentElement).fontSize),
      vw: innerWidth, vh: innerHeight, rowH: row ? Math.round(row.getBoundingClientRect().height) : null,
      vScroll: ov.scrollHeight - ov.clientHeight, hScroll: ov.scrollWidth - ov.clientWidth,
      exitInside: exr ? (exr.top >= -0.5 && exr.bottom <= innerHeight + 0.5 && exr.left >= -0.5 && exr.right <= innerWidth + 0.5) : null,
      n: controls.length, controls, overlaps };
  });

  const check = (d, label) => {
    assert.ok(d.open, label + ': car mode opened');
    assert.ok(d.n >= 7, label + ': all seven car controls are on screen (got ' + d.n + ')');
    for (const ctl of d.controls) {
      assert.ok(ctl.w >= 44 && ctl.h >= 44, label + ': ' + ctl.id + ' is at least 44 both ways (' + ctl.w + 'x' + ctl.h + ')');
      assert.ok(ctl.glyphSpill <= 0.5, label + ': every glyph of ' + ctl.id + ' "' + ctl.text + '" is inside its own box (worst ' + ctl.glyphSpill + ' px past the ' + ctl.side + ' edge)');
    }
    assert.deepEqual(d.overlaps, [], label + ': no two car controls overlap');
    assert.equal(d.exitInside, true, label + ': the exit chip is inside the viewport');
    assert.equal(d.vScroll, 0, label + ': the car stage does not scroll vertically');
    assert.equal(d.hScroll, 0, label + ': the car stage does not scroll sideways');
    console.log(label + ' rowH ' + d.rowH + ' controls ' + d.controls.map((x) => x.id.replace('car-btn ', '') + ' ' + x.w + 'x' + x.h + ' spill ' + x.glyphSpill).join(' | '));
  };

  for (const [w, h] of [[390, 844], [844, 390], [568, 320]]) {
    await p.setViewportSize({ width: w, height: h });
    await p.reload();
    await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 });
    await p.waitForTimeout(1000);
    await openCar();
    for (const size of [32, 16]) {
      await cdp.send('Page.setFontSizes', { fontSizes: { standard: size, fixed: size } });
      await p.waitForTimeout(500);
      const d = await read();
      check(d, w + 'x' + h + ' @' + (size === 32 ? '200%' : '100%'));
    }
  }
  assert.deepEqual(errors, []);
  console.log('PASS every car control keeps its own label inside its own box at 100% and 200%, at all three sizes');
});
