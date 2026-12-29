// Round w27 (lane w27, library select panel): the queue answer names the queue, not the list on screen.
//
// Measured on d9d1ffdd2 with four favourites ticked and all four already in the queue:
//
//   Add to queue   queue stays 4, panel "0 selected"
//                  note: "Already in that list."
//
// The panel's list selector was on Favourites and the rows are in Favourites - that is where they came from - so the
// sentence names the one list that is not the reason nothing was added, and never names the queue. The app's own row
// chip already answers this with "Already in the queue". The guard checks both sides: the queue answer when nothing
// can be added, and the add sentence when rows do go in.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  const vid = (pre, i) => (pre + i.toString(36) + 'abcdefghijklmnop').slice(0, 11);
  const favs = [
    { id: vid('f', 1), title: 'Alpha one', dur: 600 },
    { id: vid('f', 2), title: 'Bravo two', dur: 600 },
    { id: vid('f', 3), title: 'Charlie three', dur: 600 },
    { id: vid('f', 4), title: 'Delta four', dur: 600 }
  ];
  const seed = async (queuedCount) => {
    await p.evaluate(({ queuedCount, favs }) => {
      localStorage.clear();
      localStorage.setItem('vp-tour.v1', '1');
      localStorage.setItem('vp-lang-offer.v1', '1');
      localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
      const queue = favs.slice(0, queuedCount).map((f) => ({ id: f.id, title: f.title }));
      localStorage.setItem('vp-library.v1', JSON.stringify({ queue, favs, later: [], hist: [], playlists: [] }));
    }, { queuedCount, favs });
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
    const notes = Array.from(document.querySelectorAll('.toast,[role=status]')).filter(drawn).map(txt)
      .filter((t) => /already|added|queue/i.test(t)
        && !/^No video in Watch later|^Saved on this device|^Recovery waits|^No media links|^Add videos to the queue, give it a name|^Nothing fits|^Shuffle off|^Matches:|^0 \/ |videos in queue$|^No saved media links/i.test(t));
    const lib = (() => { try { const l = JSON.parse(localStorage.getItem('vp-library.v1') || '{}'); return { q: (l.queue || []).length }; } catch (e) { return { q: -1 }; } })();
    return { notes, q: lib.q, info: txt(document.getElementById('selInfo')) };
  });
  const press = async () => {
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

  // A: every ticked row is already queued - the answer names the queue.
  await seed(4);
  const a = await press();
  console.log('A all already queued: ' + JSON.stringify(a));
  const noteA = a.seen.notes.join(' | ');
  assert.equal(a.seen.q, 4, 'nothing was added: ' + JSON.stringify(a.seen.q));
  assert.equal(/Already in that list/i.test(noteA), false,
    'the answer does not name the list on screen, where the rows already are: ' + JSON.stringify(noteA));
  assert.match(noteA, /already in the queue/i, 'it names the queue: ' + JSON.stringify(noteA));

  // B: two of the four are queued - the add still says so, and nothing claims the rows were already there.
  await seed(2);
  const b = await press();
  console.log('B half queued: ' + JSON.stringify(b));
  const noteB = b.seen.notes.join(' | ');
  assert.equal(b.seen.q, 4, 'the two that were not queued went in: ' + JSON.stringify(b.seen.q));
  assert.equal(/Already in that list/i.test(noteB), false, 'and no wrong-list answer: ' + JSON.stringify(noteB));
  assert.match(noteB, /Added to the queue/i, 'the add is still said: ' + JSON.stringify(noteB));
});
