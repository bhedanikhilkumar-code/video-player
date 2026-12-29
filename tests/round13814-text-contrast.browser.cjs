#!/usr/bin/env node
// Round 13814 (w4): no text a person can see is under its own AA contrast line, measured against the background it sits on.
//
// GUARD-BUDGET: 45
// One boot. Every visible leaf text node is measured against the first opaque background above it, at the size it is drawn, with
// the large-text allowance applied only where it is earned. The two controls that failed on the base are named in the round; the
// accepting case is three controls that already passed and must still pass, and the count floor is what stops a broken scan from
// passing by measuring nothing.
const assert = require('node:assert/strict');
const path = require('node:path');
const harness = require(require('node:path').join(__dirname, 'round538-harness.cjs'));

// The tree this guard measures is the tree it lives in, unless one is named (see 13809's abort at 05:16).
const ROOT = path.resolve(process.argv[2] || path.join(__dirname, '..'));
process.chdir(ROOT);

(async () => {
  await harness(async ({ p }) => {
    await p.waitForTimeout(1500);
    const out = await p.evaluate(() => {
      const parse = (c) => {
        const m = String(c).match(/rgba?\(([^)]+)\)/);
        if (m) { const [r, g, b, a] = m[1].split(',').map(Number); return { r, g, b, a: a === undefined ? 1 : a }; }
        const s2 = String(c).match(/color\(srgb\s+([-\d.]+)\s+([-\d.]+)\s+([-\d.]+)(?:\s*\/\s*([-\d.]+))?\)/);
        if (s2) return { r: +s2[1] * 255, g: +s2[2] * 255, b: +s2[3] * 255, a: s2[4] === undefined ? 1 : +s2[4] };
        return null;
      };
      const lum = (c) => { const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); };
        return 0.2126 * f(c.r) + 0.7152 * f(c.g) + 0.0722 * f(c.b); };
      const ratio = (a, b) => { const l1 = lum(a), l2 = lum(b); const hi = Math.max(l1, l2), lo = Math.min(l1, l2); return (hi + 0.05) / (lo + 0.05); };
      const bgOf = (el) => { let e = el; while (e && e !== document.documentElement) {
          const c = parse(getComputedStyle(e).backgroundColor); if (c && c.a > 0.5) return c; e = e.parentElement; }
        return { r: 0, g: 0, b: 0, a: 1 }; };
      const vis = (el) => { const r = el.getBoundingClientRect(); const cs = getComputedStyle(el);
        return r.width > 4 && r.height > 4 && cs.visibility !== 'hidden' && cs.display !== 'none' && Number(cs.opacity) > 0.4; };
      const bad = []; let checked = 0; const seen = {};
      [...document.querySelectorAll('body *')].forEach((el) => {
        if (el.children.length > 0) return;
        const txt = (el.textContent || '').trim();
        if (!txt || txt.length < 2) return;
        if (!vis(el)) return;
        const cs = getComputedStyle(el);
        const fg = parse(cs.color); if (!fg || fg.a < 0.5) return;
        const bg = bgOf(el);
        const size = parseFloat(cs.fontSize); const bold = (parseInt(cs.fontWeight, 10) || 400) >= 700;
        const large = size >= 24 || (size >= 18.66 && bold);
        const need = large ? 3 : 4.5;
        const got = ratio(fg, bg);
        checked += 1;
        const id = el.id || String(el.className).slice(0, 30) || el.tagName;
        seen[id] = Math.round(got * 100) / 100;
        if (got < need) bad.push({ id, text: txt.slice(0, 30), ratio: Math.round(got * 100) / 100, need });
      });
      return { checked, bad: bad.slice(0, 12), seen };
    });
    assert.ok(out.checked >= 1000, 'the scan measured only ' + out.checked + ' text nodes, so it is not measuring the page');
    assert.equal(out.bad.length, 0, 'text under its own contrast line: ' +
      out.bad.map((b) => b.id + ' ' + b.ratio + '/' + b.need + ' "' + b.text + '"').join(', '));
    for (const id of ['loadBtn', 'musicModeBtn', 'dlInfoBtn']) {
      const got = out.seen[id];
      assert.ok(got !== undefined, id + ' was not measured at all');
      assert.ok(got >= 4.5, id + ' fell to ' + got + ':1, under the AA line it cleared on the base');
    }
    console.log('PASS ' + out.checked + ' visible text nodes, none under its own AA line, and loadBtn/musicModeBtn/dlInfoBtn still clear it');
  });
})().catch((e) => { console.log('FAIL ' + String((e && e.message) || e).split('\n')[0].slice(0, 400)); process.exit(1); });
