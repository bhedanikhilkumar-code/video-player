// Round 9245: High contrast reaches the captions the browser draws from a subtitle file.
//
// The in-app High contrast switch and the operating system's stronger-contrast setting both restyle the app's own
// caption bar and the YouTube cue box, but nothing reached `video::cue` - the captions the browser paints from a
// <track>. Those kept the default translucent black behind them, so the mode that exists to make text legible skipped
// exactly the captions a person loads themselves. The person's own background choice still wins over both.
const assert = require('node:assert/strict');

require('./round538-harness.cjs')(async ({ p, boot }) => {
  await boot();

  const rules = await p.evaluate(() => {
    const out = { base: [], high: [], media: [], none: [], solid: [] };
    const walk = (list, media) => {
      for (const r of list) {
        if (r.cssRules && r.cssRules.length) { walk(r.cssRules, r.conditionText || media); continue; }
        const sel = r.selectorText || '';
        if (sel.indexOf('video::cue') < 0) continue;
        const entry = { sel, media: media || '', css: r.style.cssText };
        if (media && /prefers-contrast/.test(media)) out.media.push(entry);
        else if (/high-contrast/.test(sel)) out.high.push(entry);
        else if (/lp-bg-none/.test(sel)) out.none.push(entry);
        else if (/lp-bg-solid/.test(sel)) out.solid.push(entry);
        else out.base.push(entry);
      }
    };
    for (const s of document.styleSheets) { try { walk(s.cssRules, ''); } catch (e) {} }
    return out;
  });

  assert.ok(rules.base.length >= 1, 'the ordinary caption rule is still there (' + JSON.stringify(rules.base) + ')');
  assert.ok(/rgba\(0, 0, 0, 0\.55\)|rgba\(0,0,0,.55\)/.test(rules.base.map((r) => r.css).join(' ')), 'and it is still the translucent black (' + JSON.stringify(rules.base) + ')');

  assert.ok(rules.high.length >= 1, 'High contrast styles the browser captions (' + JSON.stringify(rules) + ')');
  const highCss = rules.high.map((r) => r.css).join(' ');
  assert.ok(/rgb\(0, 0, 0\)|#000/.test(highCss), 'with an opaque background (' + highCss + ')');
  assert.ok(/text-shadow:\s*none/.test(highCss), 'and no shadow (' + highCss + ')');

  assert.ok(rules.media.length >= 1, "the device's stronger-contrast setting styles them too (" + JSON.stringify(rules.media) + ')');
  const mediaCss = rules.media.map((r) => r.css).join(' ');
  assert.ok(/rgb\(0, 0, 0\)|#000/.test(mediaCss), 'with an opaque background (' + mediaCss + ')');

  assert.ok(rules.none.length >= 1 && /transparent/.test(rules.none.map((r) => r.css).join(' ')), 'the no-background choice is untouched (' + JSON.stringify(rules.none) + ')');
  assert.ok(rules.solid.length >= 1, 'and so is the solid choice (' + JSON.stringify(rules.solid) + ')');

  await p.evaluate(() => {
    const k = 'vp-prefs.v1', v = JSON.parse(localStorage.getItem(k) || '{}');
    v.highContrast = true; localStorage.setItem(k, JSON.stringify(v));
  });
  await p.reload({ waitUntil: 'domcontentloaded' });
  await p.waitForTimeout(1200);
  const on = await p.evaluate(() => document.documentElement.classList.contains('high-contrast'));
  assert.ok(on, 'the High contrast switch still puts its class on the page');

  console.log('PASS high=' + JSON.stringify(rules.high) + ' media=' + JSON.stringify(rules.media));
});
