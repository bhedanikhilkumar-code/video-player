const assert = require('node:assert/strict');

require('./round538-harness.cjs')(async ({ p, boot }) => {
  const TITLE = '\u05e9\u05d9\u05e8 \u05d1\u05e2\u05d1\u05e8\u05d9\u05ea';
  await p.evaluate((TITLE) => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-library.v1', JSON.stringify({
      hist: [], queue: [], later: [],
      favs: [{ id: 'vid00000001', title: TITLE }, { id: 'vid00000002', title: TITLE + '!' }]
    }));
  }, TITLE);
  await boot();
  await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 });
  await p.evaluate(() => { const c = document.getElementById('repeatCard'); if (c && !c.open) { c.open = true; c.dispatchEvent(new Event('toggle')); } });
  await p.waitForFunction(() => { const b = document.getElementById('rtRows'); return b && b.textContent.trim().length > 0; }, null, { timeout: 15000 });

  const st = await p.evaluate((TITLE) => {
    const box = document.getElementById('rtRows');
    const rows = [...box.querySelectorAll('.row')];
    const row = rows.find((r) => r.textContent.includes(TITLE));
    let name = null, count = null, dir = null;
    if (row) {
      const span = row.querySelector('span.hint');
      dir = span && getComputedStyle(span).direction;
      const node = span.firstChild;
      const rects = (str) => {
        const at = span.textContent.indexOf(str);
        if (at < 0) return null;
        const rg = document.createRange(); rg.setStart(node, at); rg.setEnd(node, at + str.length);
        const rs = [...rg.getClientRects()].filter((r) => r.width > 0);
        if (!rs.length) return null;
        return rs.map((r) => ({ left: Math.round(r.left), right: Math.round(r.right), top: Math.round(r.top), bottom: Math.round(r.bottom) }));
      };
      name = rects(TITLE);
      count = rects('2 copies');
    }
    return { text: box.textContent.trim(), rows: rows.length, rowText: row ? row.textContent.trim() : null, dir, name, count };
  }, TITLE);

  assert.equal(st.rows, 1, 'the card lists one group of repeats; it reads ' + JSON.stringify(st.text));
  assert.ok(st.rowText && st.rowText.includes('2 copies'), 'and the group counts both copies; it reads ' + JSON.stringify(st.rowText));
  assert.equal(st.dir, 'ltr', 'the row stays left to right, because it is a sentence');
  assert.ok(st.name && st.count, 'the row names the title and the count');
  assert.ok(st.name[st.name.length - 1].right <= st.count[0].left + 1,
    'the count reads after the title; title ' + JSON.stringify(st.name) + ', count ' + JSON.stringify(st.count));

  console.log('PASS the repeat-titles card finds a Hebrew pair, and the row still reads title then count');
}).catch((e) => { console.error(e.message || e); process.exitCode = 1; });
