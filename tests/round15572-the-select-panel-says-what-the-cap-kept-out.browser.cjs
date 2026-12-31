// Round w27 (lane w27, library select panel): the note names how many went into the queue and how many did not.
//
// Measured on d9f3c7454 with 48 videos in the queue, four favourites ticked in the select panel:
//
//   Add to queue   queue 48 -> 50, panel "0 selected"
//                  note: "Added to the queue 2 2 left out - the queue holds 50 videos."
//
// Two counts with nothing between them: neither how many went in nor how many did not, and the person who ticked four
// reads a line that looks like a typo. The guard holds the sentence to the state it describes - the number that went in
// is the queue's growth, the number left out is the ticked rows minus that growth - and checks that a add which fits
// every ticked row says nothing about a cap.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  const vid = (pre, i) => (pre + i.toString(36) + 'abcdefghijklmnop').slice(0, 11);
  const favs = [
    { id: vid('f', 1), title: 'Alpha one', dur: 600 },
    { id: vid('f', 2), title: 'Bravo two', dur: 600 },
    { id: vid('f', 3), title: 'Charlie three', dur: 600 },
    { id: vid('f', 4), title: 'Delta four', dur: 600 }
  ];
  const queueOf = (n) => { const q = []; for (let i = 0; i < n; i++) q.push({ id: vid('q', i), title: 'Queued ' + i, dur: 600 }); return q; };

  const seed = async (queueLen) => {
    await p.evaluate(({ queueLen, favs }) => {
      localStorage.clear();
      localStorage.setItem('vp-tour.v1', '1');
      localStorage.setItem('vp-lang-offer.v1', '1');
      localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
      const q = [];
      for (let i = 0; i < queueLen; i++) q.push({ id: ('q' + i.toString(36) + 'abcdefghijklmnop').slice(0, 11), title: 'Queued ' + i, dur: 600 });
      localStorage.setItem('vp-library.v1', JSON.stringify({ queue: q, favs, later: [], hist: [], playlists: [] }));
    }, { queueLen, favs });
    await p.reload({ waitUntil: 'load' });
    await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 });
    await p.waitForTimeout(900);
    await p.evaluate(() => { try { window.vpExpandSection('library'); } catch (e) {} });
    await p.waitForTimeout(400);
    await p.evaluate(() => { const b = document.getElementById('selBtn'); if (b && document.getElementById('selPanel').hidden) b.click(); });
    await p.waitForTimeout(600);
    await p.evaluate(() => { const b = document.getElementById('selAll'); if (b) b.click(); });
    await p.waitForTimeout(500);
  };
  const state = () => p.evaluate(() => {
    const drawn = (el) => { const r = el.getBoundingClientRect(); return r.width > 0 && r.height > 0; };
    const txt = (el) => (el ? (el.innerText || el.textContent || '').replace(/\s+/g, ' ').trim() : '');
    const notes = Array.from(document.querySelectorAll('#vpToast')).filter(drawn).map(txt)
      .filter((t) => /queue|left out|added/i.test(t) && !/^No media links|^Recovery waits|^Add videos to the queue, give it a name|^Shuffle off|^Nothing fits|^0 \/ |^50 videos in queue|^Matches:/i.test(t));
    const lib = (() => { try { const l = JSON.parse(localStorage.getItem('vp-library.v1') || '{}'); return { q: (l.queue || []).length }; } catch (e) { return { q: -1 }; } })();
    return { notes, q: lib.q, info: txt(document.getElementById('selInfo')) };
  });
  const addAndWatch = async () => {
    const before = (await state()).q;
    await p.evaluate(() => { const b = document.getElementById('selQueue'); if (b) b.click(); });
    let seen = null;
    for (let i = 0; i < 40; i++) {
      await p.waitForTimeout(250);
      const s = await state();
      if (s.notes.length) { seen = s; break; }
    }
    return { before, seen: seen || (await state()) };
  };

  // A: 48 in the queue and four ticked - two go in, two do not, and the note says which is which.
  await seed(48);
  const a = await addAndWatch();
  console.log('A the add: ' + JSON.stringify(a));
  assert.equal(a.seen.q, 50, 'the queue took two and stopped at its cap: ' + JSON.stringify(a.seen.q));
  const noteA = a.seen.notes.join(' | ');
  assert.match(noteA, /\b2\b[^0-9]{1,40}\b2\b/,
    'the note names both counts: ' + JSON.stringify(noteA));
  assert.equal(/Added to the queue 2 2 /.test(noteA), false,
    'the two counts are not run together with nothing between them: ' + JSON.stringify(noteA));
  assert.match(noteA, /left out/i, 'and it says the cap is why: ' + JSON.stringify(noteA));
  const grown = a.seen.q - a.before;
  const m = /(\d+)\s+added to the queue\s*,\s*(\d+)\s+left out/i.exec(noteA) || /(\d+)\s+left out/i.exec(noteA);
  assert.ok(m, 'the note carries the counts in words: ' + JSON.stringify(noteA));
  assert.equal(Number(m[1]), grown, 'the number it says went in is the queue growth: ' + JSON.stringify({ said: m[1], grown }));

  // B: 40 in the queue and four ticked - all four fit, and the note says nothing about a cap.
  await seed(40);
  const b = await addAndWatch();
  console.log('B the add that fits: ' + JSON.stringify(b));
  assert.equal(b.seen.q, 44, 'all four went in: ' + JSON.stringify(b.seen.q));
  const noteB = b.seen.notes.join(' | ');
  assert.equal(/left out/i.test(noteB), false, 'nothing was left out, so the note does not say so: ' + JSON.stringify(noteB));
  assert.match(noteB, /Added to the queue/i, 'and it still says the add happened: ' + JSON.stringify(noteB));
});
