const assert = require('node:assert/strict');

require('./round538-harness.cjs')(async ({ p, boot }) => {
  const NAME = 'שיר בעברית';
  await p.evaluate((NAME) => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-library.v1', JSON.stringify({ hist: [], favs: [], queue: [], later: [
      { id: 'vid00000001', title: NAME, ts: Date.now() - 3 * 864e5 },
      { id: 'vid00000002', title: 'second', ts: Date.now() - 1 * 864e5 }
    ] }));
  }, NAME);
  await boot();
  await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 });
  await p.waitForFunction(() => { const el = document.getElementById('laterOldLine'); return el && !el.hidden && el.textContent.trim().length > 5; }, null, { timeout: 15000 });

  const st = await p.evaluate((NAME) => {
    const el = document.getElementById('laterOldLine');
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
  assert.equal(st.rowDir, 'ltr', 'the line stays left to right, because it is a sentence');
  assert.ok(st.name, 'the parked video is named in the line; it reads ' + JSON.stringify(st.text));
  assert.ok(st.sep && st.age, 'and the line still says how long it has waited; it reads ' + JSON.stringify(st.text));
  assert.ok(st.name[st.name.length - 1].right <= st.sep[0].left + 1,
    'the separator reads after the name, not pulled into its run; name ' + show(st.name) + ', separator ' + show(st.sep));
  assert.equal(st.age.length, 1,
    'the age stays one piece beside the name rather than splitting around it; age ' + show(st.age));
  assert.ok(st.age[0].left >= st.sep[st.sep.length - 1].right - 1,
    'and it reads after the separator, so the line reads name, separator, age; separator ' + show(st.sep) + ', age ' + show(st.age));

  console.log('PASS the oldest-parked line keeps the separator and the age after the name');
}).catch((e) => { console.error(e.message || e); process.exitCode = 1; });
