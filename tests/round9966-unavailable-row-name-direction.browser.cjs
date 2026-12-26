// Round 9966 (worker 17): the row that says an unavailable video was found, and where.
//
// The row's whole text is the name, a separator and the lists the video is in - "name - Favourites" - so round 9212's
// rule says the row stays LTR and no dir goes on it. That left the name laid out left to right inside the row, which is
// the other half of this lane's seam. The name now has its own <bdi dir="auto"> inside the row - round 9923's split, the
// third site to get it - so it lays out right to left and isolates from the separator and the list names while the row's
// own direction is unchanged.
//
// The test asks by measurement: it finds the element inside the row whose text is exactly the name and reads the
// direction it computes, so a plain span holding the name fails it.
const assert = require('node:assert/strict');

require('./round538-harness.cjs')(async ({ p, boot }) => {
  const NAME = 'שיר ארוך בעברית';
  await p.evaluate((NAME) => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], favs: [{ id: 'aaaaaaaaaaa', title: NAME }], later: [], hist: [] }));
  }, NAME);
  await boot();
  await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 });

  // The thumbnail probe is stubbed: the sentinel id answers as a real 480px picture, every other id as the 120px grey
  // one YouTube returns for a video that is gone.
  await p.evaluate(() => {
    window.Image = class {
      constructor() { this.naturalWidth = 0; }
      set src(v) { const id = String(v).split('/vi/')[1].split('/')[0]; this.naturalWidth = id === 'dQw4w9WgXcQ' ? 480 : 120; setTimeout(() => { if (this.onload) this.onload(); }, 0); }
      get src() { return ''; }
    };
    const c = document.getElementById('deadCard'); if (c) c.open = true;
  });
  await p.waitForTimeout(400);
  await p.evaluate(() => document.getElementById('dvGo').click());
  await p.waitForFunction(() => /unavailable/i.test((document.getElementById('dvMsg') || {}).textContent || ''), null, { timeout: 30000 });

  const st = await p.evaluate((NAME) => {
    const el = document.querySelector('#dvRows p.hint');
    if (!el) return { missing: true };
    const r = el.getBoundingClientRect();
    let name = null;
    for (const child of el.querySelectorAll('*')) {
      if (child.children.length) continue;
      if (child.textContent.trim() === NAME) { name = child; break; }
    }
    return {
      visible: !!(r.width && r.height),
      rowDir: getComputedStyle(el).direction,
      text: el.textContent.trim(),
      nameFound: !!name,
      nameTag: name ? name.tagName.toLowerCase() : null,
      nameDirection: name ? getComputedStyle(name).direction : null
    };
  }, NAME);

  assert.ok(!st.missing, 'the found row is on the page');
  assert.ok(st.visible, 'the found row is visible');
  assert.equal(st.rowDir, 'ltr', 'the row itself stays left to right, because it holds a name and a list of places');
  assert.ok(st.text.includes(NAME), 'the row still shows the name; it reads ' + JSON.stringify(st.text));
  assert.ok(/Favourites/.test(st.text), 'and still names where the video was found; it reads ' + JSON.stringify(st.text));
  assert.ok(st.nameFound, 'an element inside the row holds the name and nothing else; the row reads ' + JSON.stringify(st.text));
  assert.equal(st.nameDirection, 'rtl', 'that element lays the name out right to left');
  assert.equal(st.nameTag, 'bdi', 'and it is the isolate the split added');

  console.log('PASS the name in the unavailable-video row lays out right to left while the row stays left to right');
}).catch((e) => { console.error(e); process.exitCode = 1; });
