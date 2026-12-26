const assert = require('node:assert/strict');

require('./round538-harness.cjs')(async ({ p, boot }) => {
  const NAME = 'שיר 123456';
  await p.evaluate((NAME) => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], later: [], hist: [],
      favs: [{ id: 'aaaaaaaaaaa', title: NAME }, { id: 'bbbbbbbbbbb', title: NAME }] }));
  }, NAME);
  await boot();
  await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 });
  await p.evaluate(() => { const c = document.getElementById('repeatCard'); if (c && !c.open) { c.open = true; c.dispatchEvent(new Event('toggle')); } });
  await p.waitForFunction((NAME) => { const r = document.querySelector('#rtRows span.hint'); return r && r.textContent.includes(NAME); }, NAME, { timeout: 15000 });

  const st = await p.evaluate((NAME) => {
    const el = document.querySelector('#rtRows span.hint');
    const node = el.firstChild;
    const rect = (a, b) => {
      const rg = document.createRange(); rg.setStart(node, a); rg.setEnd(node, b);
      const rs = [...rg.getClientRects()].filter((r) => r.width > 0);
      if (!rs.length) return null;
      return { left: Math.round(Math.min(...rs.map((r) => r.left))), right: Math.round(Math.max(...rs.map((r) => r.right))) };
    };
    const text = el.textContent;
    const at = text.indexOf(NAME);
    const countAt = text.indexOf('2 copies');
    return { text: text.trim(), rowDir: getComputedStyle(el).direction,
      name: at < 0 ? null : rect(at, at + NAME.length),
      count: countAt < 0 ? null : rect(countAt, countAt + '2 copies'.length) };
  }, NAME);

  assert.equal(st.rowDir, 'ltr', 'the row stays left to right, because it is a sentence');
  assert.ok(st.name, 'the repeated title is in the row; it reads ' + JSON.stringify(st.text));
  assert.ok(st.count, 'and so is the count that follows it; it reads ' + JSON.stringify(st.text));
  assert.ok(st.count.left >= st.name.right - 1, 'the count sits to the right of the title it counts, not dragged into its run; name ' + JSON.stringify(st.name) + ', count ' + JSON.stringify(st.count));

  console.log('PASS the repeat-titles row keeps the count to the right of a right-to-left title');
}).catch((e) => { console.error(e); process.exitCode = 1; });
