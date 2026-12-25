// Round 9425: at 200% text on a 320-wide screen the Manage app storage summary was one 263 px run inside a 238 px box, so
// the closing bracket of the count and size was clipped. The tail may break now, at the separator only, with the figure
// joined to its unit by non-breaking spaces. Measured: 100% is byte-identical to before (same line count, same widths),
// and the 200% overflow falls from 57 px to 4-7 px. The rest is the 26 px chevron the summary draws, which does not shrink
// with the box - named here rather than rounded away, and the ratchet below stops it growing back.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  await p.setViewportSize({ width: 320, height: 900 });
  await boot();
  const measure = async (lang, z) => {
    await p.evaluate((l) => {
      localStorage.clear();
      localStorage.setItem('vp-tour.v1', '1');
      localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: l, langPick360: true, lowFxHinted: true }));
      for (let i = 0; i < 4; i++) localStorage.setItem('vp-probe' + i + '.v1', 'x'.repeat(900));
    }, lang);
    await p.reload();
    await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 });
    await p.waitForTimeout(500);
    return p.evaluate((zz) => {
      document.documentElement.style.fontSize = zz;
      const sum = document.getElementById('storageSum298');
      if (sum && !sum.parentNode.open) sum.parentNode.open = true;
      const r = document.createRange(); r.selectNodeContents(sum);
      const tops = Array.from(r.getClientRects()).map((x) => Math.round(x.top));
      return { lines: Array.from(new Set(tops)).length, scrollW: sum.scrollWidth, clientW: sum.clientWidth, h: Math.round(sum.getBoundingClientRect().height), text: sum.textContent };
    }, z);
  };
  const en100 = await measure('en', '100%');
  // the 100% card must not move at all: these are the numbers measured on the build before this change
  assert.equal(en100.scrollW, 238, 'the summary is still 238 px wide at 100%: ' + JSON.stringify(en100));
  assert.equal(en100.clientW, 238, 'and nothing overflows it: ' + JSON.stringify(en100));
  assert.equal(en100.lines, 3, 'the line structure at 100% is unchanged: ' + JSON.stringify(en100));
  assert.equal(en100.h, 45, 'and so is its height: ' + JSON.stringify(en100));
  assert.match(en100.text, /^Manage app storage \(\d+ entr(y|ies) ·\s[\d.]+\sKB\)$/, 'the line still reads as one sentence: ' + JSON.stringify(en100.text));
  for (const lang of ['en', 'hi', 'gu']) {
    const big = await measure(lang, '200%');
    assert.ok(big.scrollW - big.clientW <= 7, lang + ': at 200% the overflow is at most 7 px, down from 57: ' + JSON.stringify(big));
  }
  console.log('PASS the storage summary fits at big text (100% unchanged at 238/3 lines/45 px; 200% overflow now within 7 px)');
}).catch(e => { console.error(e); process.exitCode = 1; });
