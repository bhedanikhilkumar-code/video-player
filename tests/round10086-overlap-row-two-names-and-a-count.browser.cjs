const assert = require('node:assert/strict');

require('./round538-harness.cjs')(async ({ p, boot }) => {
  const A = 'רשימה קטנה', B = 'רשימה גדולה יותר';
  await p.evaluate(({ A, B }) => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    const items = (n) => Array.from({ length: n }, (_, i) => ({ id: 'vid' + String(i).padStart(8, '0'), title: 'v' + i }));
    localStorage.setItem('vp-playlists.v1', JSON.stringify([
      { name: A, items: items(2) },
      { name: B, items: items(4) }
    ]));
  }, { A, B });
  await boot();
  await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 });
  await p.evaluate(() => { const c = document.getElementById('overlapCard'); if (c && !c.open) { c.open = true; c.dispatchEvent(new Event('toggle')); } });
  await p.waitForFunction((A) => { const r = document.querySelector('#ovRows span.hint'); return r && r.textContent.includes(A); }, A, { timeout: 15000 });

  const st = await p.evaluate(({ A, B }) => {
    const el = document.querySelector('#ovRows span.hint');
    const node = el.firstChild;
    const rects = (str) => {
      const at = el.textContent.indexOf(str);
      if (at < 0) return null;
      const rg = document.createRange(); rg.setStart(node, at); rg.setEnd(node, at + str.length);
      const rs = [...rg.getClientRects()].filter((r) => r.width > 0);
      if (!rs.length) return null;
      return rs.map((r) => ({ left: Math.round(r.left), top: Math.round(r.top), right: Math.round(r.right), bottom: Math.round(r.bottom) }));
    };
    return { text: el.textContent.trim(), rowDir: getComputedStyle(el).direction, a: rects(A), b: rects(B), count: rects('2/2 share') };
  }, { A, B });

  const show = (r) => (r ? JSON.stringify(r) : 'missing');
  const before = (x, y) => {
    const end = x[x.length - 1], start = y[0];
    if (start.top > end.bottom - 2) return true;
    return end.top >= start.top - 1 && end.right <= start.left + 1;
  };

  assert.equal(st.rowDir, 'ltr', 'the row stays left to right, because it is a sentence');
  assert.ok(st.a && st.b, 'both playlist names are in the row; it reads ' + JSON.stringify(st.text));
  assert.ok(st.count, 'and so is the share count; it reads ' + JSON.stringify(st.text));
  assert.ok(before(st.a, st.b), 'the smaller playlist reads before the bigger one, the order the sentence names them; small ' + show(st.a) + ', big ' + show(st.b));
  assert.ok(before(st.b, st.count), 'and the count reads after both names, not pulled into the name before it; big ' + show(st.b) + ', count ' + show(st.count));

  console.log('PASS the overlapping-playlists row keeps both names in sentence order and the count after them');
}).catch((e) => { console.error(e.message || e); process.exitCode = 1; });
