// Round 12910 (queue lane, UI): the queue list showed which row is PLAYING and nothing about which row is NEXT, so a person
// reading down the queue could not see where playback goes - the strip and the countdown bar name it, the list itself did
// not. This marks the row upnextPeek() names (the same authority the strip and the bar read, and the shuffle bag when
// shuffle is on) with an accent, a tint and a "Next" pill, and moves the mark when the next row changes.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  await p.evaluate(() => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-playlists.v1', JSON.stringify([]));
    localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [
      { id: 'aaaaaaaaaaa', title: 'One' }, { id: 'bbbbbbbbbbb', title: 'Two' }, { id: 'ccccccccccc', title: 'Three' }],
      favs: [], later: [], hist: [] }));
  });
  await boot();
  await p.waitForFunction(() => window.__vpMainOk325);
  const rows = () => p.evaluate(() => Array.prototype.slice.call(document.querySelectorAll('#queueList li')).map((li) => {
    const cs = getComputedStyle(li);
    return { title: ((li.querySelector('.lib-open') || {}).textContent || '').trim().slice(0, 10),
      marked: li.classList.contains('q-next'), pill: !!li.querySelector('.q-next-pill'),
      shadow: cs.boxShadow, bg: cs.backgroundColor, transition: cs.transitionProperty };
  }));

  await p.evaluate(() => { const b = document.querySelector('#queueList .lib-item .lib-open'); if (b) b.click(); });
  await p.waitForTimeout(1200);
  const first = await rows();
  console.log('READING playing-row-1: ' + JSON.stringify(first));
  assert.deepEqual(first.map((r) => r.marked), [false, true, false], 'the row that plays next is marked, and only it: ' + JSON.stringify(first));
  assert.ok(first[1].pill, 'the marked row carries the Next pill: ' + JSON.stringify(first[1]));
  assert.ok(first[1].shadow && first[1].shadow !== 'none', 'the mark is visible as an accent, not only a class: ' + JSON.stringify(first[1].shadow));
  assert.ok(/background-color/.test(first[1].transition), 'the mark changes state legibly rather than snapping: ' + JSON.stringify(first[1].transition));

  // The mark follows playback: play the row the mark was on, and it moves to the one after it.
  await p.evaluate(() => { const rows = document.querySelectorAll('#queueList .lib-item .lib-open'); if (rows[1]) rows[1].click(); });
  await p.waitForTimeout(1500);
  const second = await rows();
  console.log('READING after-playing-row-2: ' + JSON.stringify(second));
  assert.deepEqual(second.map((r) => r.marked), [false, false, true], 'the mark follows playback to the row that now plays next: ' + JSON.stringify(second));

  // Shuffle with no bag drawn has no next row in list order, so nothing is marked and nothing lies.
  await p.evaluate(() => { const b = document.getElementById('shuffleQueueBtn'); if (b) b.click(); });
  await p.waitForTimeout(1000);
  const shuf = await rows();
  console.log('READING shuffle: ' + JSON.stringify(shuf.map((r) => r.marked)));
  assert.ok(shuf.every((r) => !r.marked), 'with Shuffle on and no bag drawn no row is claimed as next: ' + JSON.stringify(shuf));
});
