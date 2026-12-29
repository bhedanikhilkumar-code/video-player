// Round 9247: "Easier reading" reaches the captions the browser draws from a subtitle file.
//
// The setting widens letters, widens words and loosens line height across the page and on the app's own caption bar,
// but nothing reached `video::cue` - so the captions the browser paints from a <track> stayed tight, and the setting a
// person turns on because reading is hard skipped exactly the text they are reading. Round 9245 found the same
// asymmetry for contrast. This test holds the two surfaces to the same values, so they cannot drift apart again.
const assert = require('node:assert/strict');

require('./round538-harness.cjs')(async ({ p, boot }) => {
  await boot();

  const found = await p.evaluate(() => {
    const out = { cue: null, own: null };
    const walk = (list, media) => {
      for (const r of list) {
        if (r.cssRules && r.cssRules.length) { walk(r.cssRules, r.conditionText || media); continue; }
        const sel = r.selectorText || '';
        if (!/easy-read/.test(sel)) continue;
        if (sel.indexOf('video::cue') >= 0) out.cue = { sel, css: r.style.cssText };
        if (sel.indexOf('subOv314') >= 0) out.own = { sel, css: r.style.cssText };
      }
    };
    for (const s of document.styleSheets) { try { walk(s.cssRules, ''); } catch (e) {} }
    return out;
  });

  assert.ok(found.own, "the app's own caption bar still follows Easier reading (" + JSON.stringify(found.own) + ')');
  assert.ok(found.cue, 'the browser-drawn captions follow it too (' + JSON.stringify(found) + ')');

  const decl = (css) => {
    const m = {};
    String(css).split(';').forEach((part) => {
      const i = part.indexOf(':');
      if (i < 0) return;
      m[part.slice(0, i).trim()] = part.slice(i + 1).trim();
    });
    return m;
  };
  const own = decl(found.own.css), cue = decl(found.cue.css);
  ['line-height', 'letter-spacing', 'word-spacing'].forEach((k) => {
    assert.equal(cue[k], own[k], 'the caption line uses the same ' + k + ' as the app bar (' + JSON.stringify([cue, own]) + ')');
  });

  // and the setting still lands on the page, with the rule following it
  await p.evaluate(() => {
    const k = 'vp-prefs.v1', v = JSON.parse(localStorage.getItem(k) || '{}');
    v.easyRead = true; localStorage.setItem(k, JSON.stringify(v));
  });
  await p.reload({ waitUntil: 'domcontentloaded' });
  await p.waitForTimeout(1200);
  const on = await p.evaluate(() => document.documentElement.classList.contains('easy-read'));
  assert.ok(on, 'the Easier reading switch still puts its class on the page');

  console.log('PASS cue=' + JSON.stringify(found.cue) + ' own=' + JSON.stringify(found.own));
});
