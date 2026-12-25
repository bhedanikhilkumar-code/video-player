// Round 10082 (worker 17): a number and its unit, at the narrowest width and beside digits that are not Latin.
//
// The desk asked for the digits-inside-an-RTL-run hazard to be settled one way or the other. It is settled here by
// measurement, and the answer is that this app has no instance of it: every string the app composes is in Hindi, Gujarati
// or English, and all three are left to right - the source holds no Arabic-Indic digit at all - so the app never puts a
// number inside a right-to-left run. What can be right to left is a name a person typed, and since rounds 9923 to 10081
// those live in their own isolate, which is what keeps the number beside them from being dragged in.
//
// So this test pins the two things that would have to stay true for that to keep holding, and both are measured:
//   1. at 320px - the narrowest width the app supports - the mix row's number and its unit stay on one line and in that
//      order, so a narrow column cannot separate "15" from "min";
//   2. a row whose name is Arabic-Indic digits followed by a Latin unit keeps the digits attached to their own unit in the
//      row's order, because the name is isolated and its weak digits cannot reorder against the text around them.
//
// If either ever fails, the hazard has an instance and the next round is a fix rather than a note.
const assert = require('node:assert/strict');

require('./round538-harness.cjs')(async ({ p, boot }) => {
  const ARABIC = '٥٦٧ videos';
  await p.setViewportSize({ width: 320, height: 720 });
  await p.evaluate((ARABIC) => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-library.v1', JSON.stringify({
      queue: [], later: [],
      favs: [{ id: 'aaaaaaaaaaa', title: 'שיר ארוך בעברית' }, { id: 'bbbbbbbbbbb', title: ARABIC }],
      hist: [{ id: 'aaaaaaaaaaa', title: 'שיר ארוך בעברית', dur: 900 }, { id: 'bbbbbbbbbbb', title: ARABIC, dur: 900 }]
    }));
  }, ARABIC);
  await boot();
  await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 });
  await p.evaluate(() => { const c = document.getElementById('mixCard'); if (c) { c.open = true; c.dispatchEvent(new Event('toggle')); } });
  await p.waitForFunction(() => document.querySelectorAll('#mxList p').length >= 2, null, { timeout: 15000 });

  const st = await p.evaluate((ARABIC) => {
    const runs = (el, a, b) => {
      const walk = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
      let node, base = 0, seen = '';
      const posOf = (want) => {
        const at = seen.indexOf(want, base);
        return at < 0 ? null : { node, start: at - base };
      };
      // flatten the element's text nodes with their offsets so a substring can be located across them
      const parts = [];
      while ((node = walk.nextNode())) { parts.push({ node, text: node.textContent, start: seen.length }); seen += node.textContent; }
      const locate = (want) => {
        const at = seen.indexOf(want);
        if (at < 0) return null;
        const from = parts.filter((q) => q.start <= at).pop();
        const to = parts.filter((q) => q.start < at + want.length).pop();
        if (!from || !to) return null;
        const rg = document.createRange();
        rg.setStart(from.node, at - from.start);
        rg.setEnd(to.node, at + want.length - to.start);
        const rs = [...rg.getClientRects()].filter((r) => r.width > 0);
        if (!rs.length) return null;
        return { left: Math.min(...rs.map((r) => r.left)), right: Math.max(...rs.map((r) => r.right)), top: Math.min(...rs.map((r) => r.top)) };
      };
      return { number: locate(a), unit: locate(b) };
    };
    const rows = [...document.querySelectorAll('#mxList p')];
    const heb = rows.find((r) => r.textContent.includes('שיר'));
    const arab = rows.find((r) => r.textContent.includes('٥٦٧'));
    return {
      hebText: heb ? heb.textContent.trim() : null,
      heb: heb ? runs(heb, '15', 'min') : null,
      arabText: arab ? arab.textContent.trim() : null,
      arab: arab ? runs(arab, '٥٦٧', 'videos') : null,
      vw: innerWidth
    };
  }, ARABIC);

  assert.equal(st.vw, 320, 'the page is at the narrowest width the app supports');
  assert.ok(st.hebText, 'the Hebrew row is on the page');
  assert.ok(st.heb && st.heb.number && st.heb.unit, 'the browser laid out the number and its unit in that row; it reads ' + JSON.stringify(st.hebText));
  assert.ok(Math.abs(st.heb.number.top - st.heb.unit.top) < 2, 'the unit stays on the number\'s own line at 320px; number ' + JSON.stringify(st.heb.number) + ', unit ' + JSON.stringify(st.heb.unit));
  assert.ok(st.heb.number.right <= st.heb.unit.left + 1, 'and the unit follows the number rather than separating from it; number ' + JSON.stringify(st.heb.number) + ', unit ' + JSON.stringify(st.heb.unit));

  assert.ok(st.arabText, 'the Arabic-Indic row is on the page');
  assert.ok(st.arab && st.arab.number && st.arab.unit, 'the browser laid out the digits and their unit; it reads ' + JSON.stringify(st.arabText));
  assert.ok(st.arab.number.right <= st.arab.unit.left + 1, 'the digits stay attached to their own unit inside the isolate; digits ' + JSON.stringify(st.arab.number) + ', unit ' + JSON.stringify(st.arab.unit));
  assert.ok(Math.abs(st.arab.number.top - st.arab.unit.top) < 2, 'and on one line at 320px; digits ' + JSON.stringify(st.arab.number) + ', unit ' + JSON.stringify(st.arab.unit));

  console.log('PASS the number and its unit stay together at 320px, with Latin digits and with Arabic-Indic ones');
}).catch((e) => { console.error(e); process.exitCode = 1; });
