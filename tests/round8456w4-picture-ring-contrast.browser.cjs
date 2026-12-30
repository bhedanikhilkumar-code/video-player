// Round 8456 (worker 4): the ring that carries the selected state in the picture rows has to clear 3:1 in both themes.
//
// These rows mark the chosen chip with `outline:2px solid rgba(10,132,255,.75)` - a 75% alpha blue. Painted pixels
// measured 2.58:1 against the card in the light theme and 2.84:1 in the dark (screenshot + pixel read, the numbers in
// the lane note), both under the 3:1 floor a non-text boundary needs, and since 8453 the ring is the only thing
// carrying the state. The colour is the accent now, which the rest of the app already uses for selection.
//
// The contrast is computed here the way it is painted: the outline colour composited over the first opaque background
// behind the chip. Comparing the outline against the chip's own background - a 4.7% alpha tint - measures nothing.
const assert = require('node:assert');
const fx = require('./vp-fixtures.cjs');

require('./round538-harness.cjs')(async ({ p }) => {
  await p.setViewportSize({ width: 390, height: 844 });
  await p.waitForTimeout(1500);
  const clip = fx.clip('sample.mp4', 5);
  await p.locator('#lpFile').setInputFiles(clip, { timeout: 60000 });
  await p.waitForFunction(() => document.getElementById('lpVideo').readyState >= 2, null, { timeout: 30000 });
  await p.waitForTimeout(1000);
  await p.evaluate(() => { const c = document.getElementById('controls'); if (c) c.hidden = false; });
  await p.waitForTimeout(400);

  const read = () => p.evaluate(async () => {
    const chips = ['nightWarmBtn', 'flipH'];   // two rows, two different per-row rules
    const parse = (s) => { const n = (s.match(/[\d.]+/g) || []).map(Number); return { rgb: n.slice(0, 3), a: n.length > 3 ? n[3] : 1 }; };
    const opaque = (el) => { let e = el; while (e && e !== document.documentElement) { const c = parse(getComputedStyle(e).backgroundColor); if (c.a === 1) return c.rgb; e = e.parentElement; } return [255, 255, 255]; };
    const over = (fg, a, bg) => fg.map((v, i) => Math.round(v * a + bg[i] * (1 - a)));
    const out = [];
    for (const id of chips) {
      const b = document.getElementById(id);
      if (!b || !b.offsetParent) continue;
      b.classList.add('active');
      await new Promise((r) => setTimeout(r, 60));
      const s = getComputedStyle(b), o = parse(s.outlineColor), bg = opaque(b);
      out.push({ id, width: s.outlineWidth, style: s.outlineStyle, ring: over(o.rgb, o.a, bg), alpha: o.a, bg });
      b.classList.remove('active');
    }
    return out;
  });
  const lum = (c) => { const [r, g, b] = c.map((v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
  const ratio = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((m, n) => n - m); return +((x + 0.05) / (y + 0.05)).toFixed(2); };

  let checked = 0;
  for (const theme of ['light', 'dark']) {
    await p.evaluate((t) => document.documentElement.setAttribute('data-theme', t), theme);
    await p.waitForTimeout(400);
    const rows = await read();
    assert.ok(rows.length >= 2, theme + ': the collector found ' + rows.length + ' active rings');
    for (const r of rows) {
      const cr = ratio(r.ring, r.bg);
      console.log('  ' + theme + ' ' + r.id + ': ring ' + JSON.stringify(r.ring) + ' on ' + JSON.stringify(r.bg) + ' = ' + cr + ':1 (' + r.width + ', alpha ' + r.alpha + ')');
      assert.strictEqual(r.width, '2px', theme + ' ' + r.id + ': the ring has to stay 2px (' + r.width + ')');
      assert.ok(cr >= 3, theme + ' ' + r.id + ': the selected ring is ' + cr + ':1 against the card, under the 3:1 floor');
      checked++;
    }
  }
  // the plant: the old blue has to fail this check, or the check proves nothing
  const planted = await p.evaluate(async () => {
    const st = document.createElement('style'); st.id = 'r8456Plant';
    st.textContent = '.look-chips .chip.active{outline-color:rgba(10,132,255,.75)!important}';
    document.head.append(st);
    await new Promise((r) => setTimeout(r, 80));
    const b = document.getElementById('nightWarmBtn'); b.classList.add('active');
    await new Promise((r) => setTimeout(r, 80));
    const s = getComputedStyle(b); const n = (s.outlineColor.match(/[\d.]+/g) || []).map(Number);
    st.remove(); b.classList.remove('active');
    return { rgb: n.slice(0, 3), a: n[3] };
  });
  const bgP = [255, 255, 255];
  const plantRing = planted.rgb.map((v, i) => Math.round(v * planted.a + bgP[i] * (1 - planted.a)));
  console.log('  plant: ' + JSON.stringify(plantRing) + ' = ' + ratio(plantRing, bgP) + ':1');
  assert.ok(ratio(plantRing, bgP) < 3, 'the check must reject the old 75% blue ring');
  console.log('PASS: ' + checked + ' selected rings clear 3:1 in both themes at 2px, and the old 75% blue is still rejected');
});
