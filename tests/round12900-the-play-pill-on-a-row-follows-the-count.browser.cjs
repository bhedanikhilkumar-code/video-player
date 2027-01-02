// Round 12900 (w11): the ▶ pill on a list row follows the count the app holds.
//
// The pill is drawn with the row (round 252) and says how many times this device has played that video, so a row reading
// "▶ 2" is the app telling a person it played the video twice. The play counter (round 7539) repaints the stats card and
// nothing else, so a row already on screen keeps the number it was drawn with. Measured on the base, six plays across two
// videos leave vp-stats.v1 at A=3 and B=2 with the card beside the rows reading "3 plays" and "2 plays", while A's history
// row still reads "▶ 2" - and the next load, which rebuilds the list, draws "▶ 3". The number was not lost, only stale,
// which is why nothing looked broken until the two surfaces were read side by side.
//
// This measures the store, the card and the row, not a sentence: the pill's text is the count itself.
const assert = require('node:assert/strict');
const test = require('./round538-harness.cjs');

const A = 'dQw4w9WgXcQ';
const B = 'abc123xyz00';

test(async ({ p, boot }) => {
  const fake = require('./fake-player-iframe.cjs');
  await p.evaluate(() => {
    localStorage.clear();
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], favs: [], later: [], hist: [] }));
  });
  await boot();
  await fake.install(p);

  const load = async (id) => {
    await p.evaluate((id) => {
      document.getElementById('linkInput').value = 'https://www.youtube.com/watch?v=' + id;
      document.getElementById('loadBtn').click();
    }, id);
    await p.waitForTimeout(2000);
    const frame = await fake.playerFrame(p);
    await frame.evaluate(() => reply({ event: 'onStateChange', info: 1 }));
    await p.waitForTimeout(1700);
    await frame.evaluate(() => reply({ event: 'onStateChange', info: 2 }));
    await p.waitForTimeout(600);
  };

  const read = () => p.evaluate(([A, B]) => {
    const pill = (id) => {
      const row = document.querySelector('#histList li[data-vid="' + id + '"]');
      if (!row) return '(no row)';
      const b = row.querySelector('.play-badge');
      return b ? (b.textContent || '').replace(/\s+/g, ' ').trim() : '(no pill)';
    };
    const card = (document.getElementById('statsList') || {}).textContent || '';
    const s = JSON.parse(localStorage.getItem('vp-stats.v1') || '{}');
    const rec = (id) => ((s.videos || {})[id] || {});
    return { pillA: pill(A), pillB: pill(B), card: card.replace(/\s+/g, ' ').trim(), playsA: rec(A).plays, playsB: rec(B).plays };
  }, [A, B]);

  // The counter's rule (round 7539): a play counts when the playing video is not the one it counted last, so A, B, A, A,
  // B, A is six starts across two videos and three of them are A's.
  await load(A); await load(B); await load(A); await load(A); await load(B); await load(A);
  await p.waitForTimeout(800);

  const r = await read();
  assert.equal(r.playsA, 3, 'the app counted three plays of A: ' + JSON.stringify(r));
  assert.equal(r.playsB, 2, 'and two of B: ' + JSON.stringify(r));
  assert.notEqual(r.card.indexOf('3 plays'), -1, 'the stats card follows the store to three plays: ' + JSON.stringify(r.card));
  assert.equal(r.pillA, '\u25B6 3', 'the row on screen follows it too, instead of the 2 it was drawn with: ' + JSON.stringify(r));
  assert.equal(r.pillB, '\u25B6 2', 'and B\'s row carries its own count: ' + JSON.stringify(r));

  console.log('PASS pillA=' + JSON.stringify(r.pillA) + ' pillB=' + JSON.stringify(r.pillB) + ' playsA=' + r.playsA + ' playsB=' + r.playsB + ' card=' + JSON.stringify(r.card.slice(0, 80)));
}).catch((e) => { console.error(e); process.exitCode = 1; });
