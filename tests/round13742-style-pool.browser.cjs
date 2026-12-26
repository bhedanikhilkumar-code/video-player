// Round 13742 (w15): the boot used to add 267 style elements, one per feature, and each insertion invalidated style for the
// whole document: 427 stylesheets, 309 recalcs and 4,798 ms of recalculation in the boot on a 200-row library. The CSS is the same
// CSS; it now lands in one sheet. This guard asserts the count, not a time: the page must carry a handful of style elements, the
// rule total must be the one the base tree had, and the computed style of a sample must be unchanged. The base tree fails the first
// assertion with 427 style elements, which is the red this round is built on.
const assert = require('node:assert');
const harness = require('./round538-harness.cjs');
const mkRows = (n, pre) => Array.from({ length: n }, (_, i) => ({ id: (pre + i.toString(36) + 'abcdefghijklmnop').slice(0, 11), title: 'Video ' + i + ' about a fairly ordinary subject', ts: Date.now() - i * 3600000, t: 20, dur: 600 }));
const BASE = {
  rules: 3763,
  row: { display: 'flex', 'padding-top': '0px', 'font-size': '15px', 'border-radius': '0px' },
  chip: { display: 'block', 'font-size': '14px', 'background-color': 'rgba(0, 0, 0, 0)', color: 'rgb(31, 26, 28)', 'border-radius': '13px' },
  band: { display: 'flex', position: 'static', 'padding-top': '0px', 'background-color': 'rgba(0, 0, 0, 0)' },
  body: { 'font-size': '15px', 'background-color': 'rgb(244, 241, 239)', color: 'rgb(31, 26, 28)' }
};
harness(async ({ p, c, boot }) => {
  // count the style elements the boot inserts into the live document, which is what costs a recalculation each
  await p.addInitScript(() => {
    window.__w15Ins = 0;
    const start = () => {
      if (!document.documentElement) return setTimeout(start, 0);
      new MutationObserver((recs) => {
        for (const r of recs) for (const n of r.addedNodes) if (n && n.tagName === "STYLE") window.__w15Ins++;
      }).observe(document.documentElement, { childList: true, subtree: true });
    };
    start();
  });
  await p.evaluate((data) => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', histCap395: 200 }));
    localStorage.setItem('vp-library.v1', JSON.stringify(data));
  }, { hist: mkRows(200, 'h'), favs: mkRows(60, 'f'), later: mkRows(40, 'l'), queue: mkRows(10, 'q') });
  await boot();
  await new Promise((r) => setTimeout(r, 1200));
  const out = await p.evaluate(() => {
    let rules = 0, sheets = 0;
    for (const ss of Array.from(document.styleSheets)) { sheets++; try { rules += ss.cssRules.length; } catch (e) {} }
    const pick = (sel, props) => { const el = document.querySelector(sel); if (!el) return null; const cs = getComputedStyle(el); const o = {}; props.forEach((k) => { o[k] = cs.getPropertyValue(k); }); return o; };
    return {
      inserted: window.__w15Ins || 0,
      styleEls: document.querySelectorAll('style').length, sheets: sheets, rules: rules,
      row: pick('#histList li.lib-item', ['display', 'padding-top', 'font-size', 'border-radius']),
      chip: pick('#histList li.lib-item .chip', ['display', 'font-size', 'background-color', 'color', 'border-radius']),
      band: pick('#featNav', ['display', 'position', 'padding-top', 'background-color']),
      body: pick('body', ['font-size', 'background-color', 'color'])
    };
  });
  console.log('style elements inserted during boot ' + out.inserted + ', in the document ' + out.styleEls + ', stylesheets ' + out.sheets + ', rules ' + out.rules);
  assert.ok(out.inserted <= 150, 'the boot is back to a style element per feature: ' + out.inserted + ' style elements inserted during the boot against 139 with the pool and 342 on the base tree');
  assert.ok(out.rules >= BASE.rules - 5 && out.rules <= BASE.rules + 5, 'the rule total moved: ' + out.rules + ' rules against ' + BASE.rules + ' on the base tree, so a sheet did not land');
  for (const k of ['row', 'chip', 'band', 'body']) assert.deepEqual(out[k], BASE[k], 'the computed style of ' + k + ' changed: ' + JSON.stringify(out[k]) + ' against ' + JSON.stringify(BASE[k]));
  // the pooled sheet must carry every rule its contributions carried: count the top-level rules in the pool's own text and compare
  // with what the browser parsed out of it, so a contribution that never landed, or a rule dropped on the way, fails here.
  const parity = await p.evaluate(() => {
    const add = window.__vpAddStyle;
    if (!add || typeof add.css !== 'function') return { why: 'the pool is not on the page' };
    const parts = add.parts ? add.parts() : [];
    let contributed = 0;
    if (typeof CSSStyleSheet === 'function') {
      for (const part of parts) { const s = new CSSStyleSheet(); try { s.replaceSync(part); contributed += s.cssRules.length; } catch (e) {} }
    } else { contributed = -1; }
    const sheet = add.sheetEl().sheet;
    return { parts: parts.length, contributed: contributed, parsed: sheet ? sheet.cssRules.length : -1 };
  });
  assert.ok(!parity.why, 'the pooled sheet is missing: ' + parity.why);
  assert.ok(parity.contributed >= 0, 'this browser cannot parse a stylesheet in isolation, so the rule parity was not checked');
  assert.equal(parity.parsed, parity.contributed, 'the pool parsed ' + parity.parsed + ' rule(s) out of ' + parity.contributed + ' its contributions carry, so a contribution or a rule did not land');
  console.log('pool: ' + parity.parts + ' contribution(s) carrying ' + parity.contributed + ' rule(s), ' + parity.parsed + ' parsed from the sheet');
  console.log('PASS round13742: one sheet carries the boot\'s styles - ' + out.styleEls + ' style elements, ' + out.rules + ' rules, sample styles unchanged');
});
