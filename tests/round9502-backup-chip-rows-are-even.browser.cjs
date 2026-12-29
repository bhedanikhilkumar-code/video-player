// Round 9502 (w2): the backup chips wrapped into ragged pairs once their labels said what they do.
//
// Measured at a 390px phone width before this round: "Export backup" 110px beside "Export settings, without lists"
// 195px, then the list picker 124px beside "Export Favourites" 141px, then "Copy backup to clipboard" 191px beside
// "Import backup" 96px. The pairs were real but the widths were not, so the card read as a stack of odd widths
// instead of a grid. Half the row turned out to be too little for these labels on a card this narrow - a half is
// 142px at a 1280px window and "Export settings, without lists" needs 195px - so the pairs wrapped their labels and
// then stopped pairing at all. Each chip now takes the whole row: one per line, every label on one line.
const assert = require('node:assert/strict');

require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await boot();
  await p.evaluate(() => { const s = JSON.parse(localStorage.getItem('vp-prefs.v1') || '{}'); s.lang = 'en'; s.langPick360 = true; localStorage.setItem('vp-prefs.v1', JSON.stringify(s)); });
  await p.reload({ waitUntil: 'domcontentloaded' });
  await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 });
  await p.waitForTimeout(500);

  for (const width of [390, 1280]) {
    await p.setViewportSize({ width, height: 900 });
    await p.waitForTimeout(500);
    const rows = await p.evaluate(() => {
      const chips = [...document.querySelectorAll('.lib-tools > .chip')].filter((c) => c.offsetParent !== null);
      const byRow = new Map();
      for (const c of chips) {
        const r = c.getBoundingClientRect();
        const key = Math.round(r.top / 4);
        if (!byRow.has(key)) byRow.set(key, []);
        byRow.get(key).push({ w: Math.round(r.width), h: Math.round(r.height), text: c.textContent.replace(/\s+/g, ' ').trim().slice(0, 30), clipped: c.scrollWidth > c.clientWidth + 2 });
      }
      return [...byRow.values()].map((row) => ({ count: row.length, widths: row.map((x) => x.w), heights: row.map((x) => x.h), texts: row.map((x) => x.text), clipped: row.some((x) => x.clipped) }));
    });
    assert.ok(rows.length >= 3, width + ': the chips wrap into rows (' + rows.length + ')');
    for (const row of rows) {
      // The disagreement this round is about: chips in one row were not the same width.
      const spread = Math.max(...row.widths) - Math.min(...row.widths);
      assert.ok(spread <= 3, width + ': a row of chips is even - ' + row.texts.join(' | ') + ' (' + row.widths.join(' / ') + ')');
      assert.equal(row.count, 1, width + ': one chip to a row (' + row.texts.join(' | ') + ')');
      assert.ok(!row.clipped, width + ': no label is cut - ' + row.texts.join(' | '));
      assert.ok(row.heights.every((h) => h <= 52), width + ': every label stays on one line - ' + row.texts.map((t, i) => t + ' ' + row.heights[i] + 'px').join(' | '));
    }
  }
  assert.deepEqual(errors, []);
  console.log('PASS the backup chips wrap into even rows at phone and desktop width, with every label whole');
}).catch((e) => { console.error(e); process.exitCode = 1; });
