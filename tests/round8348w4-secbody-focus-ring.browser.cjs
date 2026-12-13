// Round 8348 (worker 4): a control inside a section body (.sec-body-in, overflow:hidden) draws its focus ring with
// outline-offset 0, so the ring lands ON the control's own fill instead of outside it. On a teal .btn that is a teal
// ring on a teal button: #dlInfoBtn measured a maximum focus-induced change of 2.01:1, against the 3:1 WCAG 1.4.11
// asks of the indicator. Its siblings outside a section body (#loadBtn, #musicModeBtn) draw the same ring 2px outside
// and measure 4.13:1, which is why this only shows up here.
//
// Measured on the unpatched tree: #dlInfoBtn 102x52 at 33,472, computed outline 3px solid rgb(58,138,119) offset 0px,
// button fill color(srgb 0.1956 0.4654 0.4013), best changed pixel 171,199,192 -> 75,147,130 = 2.01:1.
//
// The test walks every visible button inside a section body, screenshots it, focuses it with :focus-visible forced by
// a real key press, screenshots again, and takes the strongest pixel change in the box plus 6px around it. That is the
// focus indicator, wherever the author drew it - ring, inset ring, fill or underline - so a fix of any shape passes.
const assert = require('node:assert');

const lum = (c) => { const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }; return 0.2126 * f(c[0]) + 0.7152 * f(c[1]) + 0.0722 * f(c[2]); };
const ratio = (a, b) => { const la = lum(a), lb = lum(b); return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05); };

require('./round538-harness.cjs')(async ({ p, origin }) => {
  const fx = require('./vp-fixtures.cjs');
  const { decodePNG } = require('./w4-measure.cjs');

  await p.setViewportSize({ width: 390, height: 844 });
  await p.evaluate(() => { localStorage.clear(); localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true, theme: 'light' })); });
  await p.goto(origin + '?cb=r8348', { waitUntil: 'domcontentloaded' });
  await p.waitForFunction(() => window.__vpMainOk325);
  await p.waitForTimeout(600);
  await p.evaluate(() => { document.documentElement.classList.add('low-fx'); document.documentElement.style.scrollBehavior = 'auto'; });
  await p.setInputFiles('#lpFile', fx.clip('sample.mp4', 5));
  await p.waitForTimeout(1400);
  await p.evaluate(() => { document.querySelectorAll('details').forEach((d) => { d.open = true; }); document.querySelectorAll('.sec-collapsed').forEach((s) => s.classList.remove('sec-collapsed')); });
  await p.waitForTimeout(500);

  const ids = await p.evaluate(() => {
    const out = [];
    for (const e of document.querySelectorAll('.sec-body-in button, .sec-body-in .btn')) {
      const cs = getComputedStyle(e);
      if (cs.display === 'none' || cs.visibility === 'hidden' || e.disabled) continue;
      const b = e.getBoundingClientRect();
      if (b.width < 8 || b.height < 8) continue;
      if (!e.id) { e.setAttribute('data-r8348', 'n' + out.length); }
      out.push(e.id || ('data-r8348=n' + (out.length - 0)) || '');
    }
    return [...new Set(out)].slice(0, 16);
  });
  assert.ok(ids.length > 0, 'no buttons found inside a section body');

  const rows = [];
  for (const id of ids) {
    const sel = id.startsWith('data-r8348') ? '[data-r8348="' + id.split('=')[1] + '"]' : '#' + id;
    await p.evaluate((s) => { const e = document.querySelector(s); if (e) e.scrollIntoView({ block: 'center', behavior: 'instant' }); }, sel);
    await p.waitForTimeout(280);
    const box = await p.evaluate((s) => { const e = document.querySelector(s); const r = e.getBoundingClientRect(); const cs = getComputedStyle(e);
      return { x: Math.round(r.left), y: Math.round(r.top), w: Math.round(r.width), h: Math.round(r.height), vh: innerHeight, off: cs.outlineOffset, oc: cs.outlineColor }; }, sel);
    if (box.y < 8 || box.y + box.h > box.vh - 8) { rows.push({ id, skipped: 'out of view' }); continue; }
    const before = decodePNG(await p.screenshot({ animations: 'disabled' }));
    await p.keyboard.press('Tab');
    const got = await p.evaluate((s) => { const e = document.querySelector(s); e.focus(); return e.matches(':focus-visible'); }, sel);
    await p.waitForTimeout(200);
    const after = decodePNG(await p.screenshot({ animations: 'disabled' }));
    let best = 0, at = '';
    for (let y = Math.max(0, box.y - 6); y < Math.min(after.h, box.y + box.h + 6); y += 1)
      for (let x = Math.max(0, box.x - 6); x < Math.min(after.w, box.x + box.w + 6); x += 1) {
        const a = before.px(x, y), b = after.px(x, y);
        if (a.join() === b.join()) continue;
        const r = ratio(b, a);
        if (r > best) { best = r; at = a.join('/') + '->' + b.join('/'); }
      }
    await p.evaluate(() => { if (document.activeElement) document.activeElement.blur(); });
    await p.waitForTimeout(120);
    rows.push({ id, fv: got, off: box.off, oc: box.oc, best: Math.round(best * 100) / 100, at });
  }

  for (const r of rows) console.log('  ' + (r.skipped ? 'skip ' : r.best >= 3 ? 'ok   ' : 'FAIL ') + r.id + (r.skipped ? ' (' + r.skipped + ')' : ' offset=' + r.off + ' best=' + r.best.toFixed(2) + ':1 ' + r.at));
  const bad = rows.filter((r) => !r.skipped && r.best < 3).map((r) => r.id + ' ' + r.best.toFixed(2) + ':1');
  assert.deepStrictEqual(bad, [], 'every button inside a section body must show a focus change of at least 3:1');
  console.log('PASS round 8348: every button inside a section body shows a >= 3:1 focus change - ' + rows.filter((r) => !r.skipped).map((r) => r.id + ' ' + r.best.toFixed(2)).join(', '));
  process.exit(0);
}).catch((e) => { console.error(e && e.message); process.exit(1); });
