// Round 13916 (playlists lane, UI): an empty playlist's queue chips say something that is not true - the unwatched chip
// claims everything is watched or already queued, and the next chip offers two impossible causes with a 0. The card already
// has a sentence for an empty playlist; the chips should use it.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  await p.evaluate(() => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-playlists.v1', JSON.stringify([{ name: 'Empty one', items: [] }]));
    localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], favs: [], later: [], hist: [] }));
  });
  await boot();
  await p.waitForFunction(() => window.__vpMainOk325);
  await p.waitForTimeout(900);
  const out = await p.evaluate(async () => {
    const labels = ['Queue playlist unwatched', 'Queue playlist top rated', 'Queue playlist next'];
    const res = [];
    for (const lab of labels) {
      const b = Array.prototype.slice.call(document.querySelectorAll('#plList button, .pl-card button')).filter(x => (x.textContent || '').indexOf(lab) >= 0)[0];
      if (!b) { res.push({ lab, said: 'no chip' }); continue; }
      b.click();
      await new Promise(r => setTimeout(r, 600));
      const t = document.getElementById('vpToast');
      const m = document.getElementById('plMsg');
      res.push({ lab, said: ((m ? m.textContent : '') + ' ' + (t ? t.textContent : '')).trim().slice(0, 120) });
    }
    return { res, queue: (JSON.parse(localStorage.getItem('vp-library.v1') || '{}').queue || []).length };
  });
  console.log('READING after: ' + JSON.stringify(out));
  assert.equal(out.res.length, 3, 'the card offers all three queue chips');
  out.res.forEach(function (r) {
    assert.notEqual(r.said, 'no chip', 'the card offers ' + r.lab);
    assert.match(r.said, /No videos in this playlist yet\./, r.lab + ' says the playlist is empty: ' + JSON.stringify(r.said));
    assert.doesNotMatch(r.said, /watched or already queued|or queue full/, r.lab + ' does not claim something that cannot be true: ' + JSON.stringify(r.said));
  });
  assert.equal(out.queue, 0, 'nothing reached the queue: ' + JSON.stringify(out.queue));
});
