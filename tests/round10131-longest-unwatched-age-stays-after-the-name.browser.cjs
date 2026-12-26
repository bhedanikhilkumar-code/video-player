const assert = require('node:assert/strict');

require('./round538-harness.cjs')(async ({ p, boot }) => {
  const NAME = 'שיר בעברית';
  await p.evaluate((NAME) => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-library.v1', JSON.stringify({
      hist: [{ id: 'vid00000001', ts: Date.now() - 3 * 864e5 }, { id: 'vid00000002', ts: Date.now() - 1 * 864e5 }],
      favs: [{ id: 'vid00000001', title: NAME }, { id: 'vid00000002', title: 'other' }],
      queue: [], later: []
    }));
  }, NAME);
  await boot();
  await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 });
  await p.waitForFunction(() => { const b = document.getElementById('favStaleBtn'); return b && !b.hidden && b.textContent.trim().length > 5; }, null, { timeout: 15000 });

  const st = await p.evaluate((NAME) => {
    const el = document.getElementById('favStaleBtn');
    const node = el.firstChild;
    const rects = (str) => {
      const at = el.textContent.indexOf(str);
      if (at < 0) return null;
      const rg = document.createRange(); rg.setStart(node, at); rg.setEnd(node, at + str.length);
      const rs = [...rg.getClientRects()].filter((r) => r.width > 0);
      if (!rs.length) return null;
      return rs.map((r) => ({ left: Math.round(r.left), top: Math.round(r.top), right: Math.round(r.right), bottom: Math.round(r.bottom) }));
    };
    return { text: el.textContent.trim(), rowDir: getComputedStyle(el).direction, name: rects(NAME), sep: rects('\u00b7'), age: rects('3 days ago') };
  }, NAME);

  const show = (r) => (r ? JSON.stringify(r) : 'missing');
  assert.equal(st.rowDir, 'ltr', 'the chip stays left to right, because it is a sentence');
  assert.ok(st.name, 'the favourite is named in the chip; it reads ' + JSON.stringify(st.text));
  assert.ok(st.sep && st.age, 'and the chip still says how long it has waited; it reads ' + JSON.stringify(st.text));
  assert.ok(st.name[st.name.length - 1].right <= st.sep[0].left + 1,
    'the separator reads after the name, not pulled into its run; name ' + show(st.name) + ', separator ' + show(st.sep));
  assert.ok(st.age[0].left >= st.sep[st.sep.length - 1].right - 1,
    'the age starts after the separator, so the chip reads name, separator, age; separator ' + show(st.sep) + ', age ' + show(st.age));
  for (let i = 1; i < st.age.length; i++) {
    assert.ok(st.age[i].top > st.age[i - 1].bottom - 2,
      'and where the narrow chip wraps, the age continues on the next line rather than splitting around the name; age ' + show(st.age));
  }

  console.log('PASS the longest-unwatched chip keeps the separator and the age after the name');
}).catch((e) => { console.error(e.message || e); process.exitCode = 1; });
