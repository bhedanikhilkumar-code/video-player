// Round 9969 (worker 17): the mix preview row, where an ordinal, a name and a length share one line.
//
// The row reads "1. name - 12 min", so round 9212's rule says the row stays LTR. That left the name laid out left to
// right inside it, and this is the first row in the sweep where a number has to stay put beside an RTL name: the ordinal
// orders the mix, so it must not slide to the other end of the line when the name is Hebrew. The name now has its own
// <bdi dir="auto"> with the ordinal written before it and the separator and length after it - round 9923's split, fifth
// site - so the name lays out right to left and nothing around it moves.
//
// The test asks by measurement: the element inside the row whose text is exactly the name must compute rtl, the row must
// stay ltr, and the row's text must still begin with the ordinal and end with the length.
const assert = require('node:assert/strict');

require('./round538-harness.cjs')(async ({ p, boot }) => {
  const NAME = 'שיר ארוך בעברית';
  await p.evaluate((NAME) => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    // The mix takes its lengths from the per-video info cache or from history, not from the list entry, so the seed puts
    // the durations in history - unfinished, so the "skip watched" box does not drop them.
    localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], favs: [{ id: 'aaaaaaaaaaa', title: NAME }, { id: 'bbbbbbbbbbb', title: 'Second video' }], later: [], hist: [{ id: 'aaaaaaaaaaa', title: NAME, dur: 900 }, { id: 'bbbbbbbbbbb', title: 'Second video', dur: 600 }] }));
  }, NAME);
  await boot();
  await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 });
  await p.evaluate(() => { const c = document.getElementById('mixCard'); if (c) { c.open = true; c.dispatchEvent(new Event('toggle')); } });
  await p.waitForFunction(() => document.querySelectorAll('#mxList p').length > 0, null, { timeout: 15000 });

  const st = await p.evaluate((NAME) => {
    const rows = [...document.querySelectorAll('#mxList p')];
    const el = rows.find((r) => r.textContent.includes(NAME));
    if (!el) return { missing: true, rows: rows.map((r) => r.textContent.trim()) };
    const r = el.getBoundingClientRect();
    let name = null;
    for (const child of el.querySelectorAll('*')) {
      if (child.children.length) continue;
      if (child.textContent.trim() === NAME) { name = child; break; }
    }
    const kids = Array.prototype.map.call(el.childNodes, (n) => n.nodeType === 3 ? 'text' : n.tagName.toLowerCase());
    return {
      visible: !!(r.width && r.height),
      rowDir: getComputedStyle(el).direction,
      text: el.textContent.trim(),
      nameFound: !!name,
      nameTag: name ? name.tagName.toLowerCase() : null,
      nameDirection: name ? getComputedStyle(name).direction : null,
      kids
    };
  }, NAME);

  assert.ok(!st.missing, 'the mix row for the Hebrew name is on the page; the rows read ' + JSON.stringify(st.rows || []));
  assert.ok(st.visible, 'the mix row is visible');
  assert.equal(st.rowDir, 'ltr', 'the row itself stays left to right, because it holds an ordinal and a length');
  assert.ok(st.text.includes(NAME), 'the row still shows the name; it reads ' + JSON.stringify(st.text));
  assert.match(st.text, /^1\. /, 'the ordinal still starts the row; it reads ' + JSON.stringify(st.text));
  assert.match(st.text, / - 15 min$/, 'and the length still ends it; it reads ' + JSON.stringify(st.text));
  assert.ok(st.nameFound, 'an element inside the row holds the name and nothing else; the row reads ' + JSON.stringify(st.text));
  assert.equal(st.nameDirection, 'rtl', 'that element lays the name out right to left');
  assert.equal(st.nameTag, 'bdi', 'and it is the isolate the split added');
  assert.deepEqual(st.kids, ['text', 'bdi', 'text'], 'the ordinal comes before the name and the separator after it; the row is ' + JSON.stringify(st.kids));

  console.log('PASS the name in the mix row lays out right to left with the ordinal before it and the length after it');
}).catch((e) => { console.error(e); process.exitCode = 1; });
