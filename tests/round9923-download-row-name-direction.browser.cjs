// Round 9923 (worker 17): the download card's rows, where the name sits inside a label.
//
// Both rows write a label and the name into one element - "Video - " or the Hindi word for video, then the title - so
// round 9212's rule says the row itself stays LTR and no dir goes on it. That left the name laid out left to right
// inside the sentence, which is the other half of this lane's seam: right-to-left text inside left-to-right text. The
// name now has its own element inside the row, so it lays out right to left and isolates from the label, the digits and
// the punctuation around it, while the row's own direction is unchanged.
//
// The test asks the question by measurement rather than by shape: find the element inside the row whose text is exactly
// the name, and read the direction it computes. It does not care whether that element is a bdi or a span, so it cannot
// pass on the implementation alone - a plain span holding the name fails it.
const assert = require('node:assert/strict');

require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  const NAME = 'שיר ארוך בעברית';
  const url = 'http://localhost:1/w17-clip.mp4';
  await p.evaluate(({ NAME, url }) => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'hi', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-dl-hist', JSON.stringify([{ url, title: NAME, kind: 'video', t: Date.now() }]));
    localStorage.setItem('vp-dl-queue.v1', JSON.stringify([{ body: { url }, title: NAME }]));
  }, { NAME, url });
  await boot();
  await p.evaluate(() => { document.querySelectorAll('details').forEach((d) => { if (!d.open) d.open = true; }); });
  await p.waitForTimeout(800);

  const st = await p.evaluate((NAME) => {
    const row = (sel) => {
      const el = document.querySelector(sel);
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
        text: el.textContent.trim().slice(0, 44),
        nameFound: !!name,
        nameDirection: name ? getComputedStyle(name).direction : null
      };
    };
    return { queue: row('#dlQ .dl-q-item .l'), hist: row('#dlHist li button.chip') };
  }, NAME);

  for (const key of ['queue', 'hist']) {
    const r = st[key];
    assert.ok(!r.missing, key + ': the row is on the page');
    assert.ok(r.visible, key + ': the row is visible');
    assert.equal(r.rowDir, 'ltr', key + ': the row itself stays left to right, because it holds a label and a name');
    assert.ok(r.text.includes(NAME), key + ': the row still shows the name in its text');
    assert.ok(r.nameFound, key + ': an element inside the row holds the name and nothing else');
    assert.equal(r.nameDirection, 'rtl', key + ': that element lays the name out right to left');
  }

  assert.deepEqual(errors, []);
  console.log('PASS the name inside both download rows lays out right to left while the row stays left to right');
}).catch((e) => { console.error(e); process.exitCode = 1; });
