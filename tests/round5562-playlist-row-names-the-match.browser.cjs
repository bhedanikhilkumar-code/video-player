// A playlist row matches on its name and on the titles of the videos inside it, so a search
// could bring back a playlist whose name had nothing to do with the word: the row showed no
// mark and read like a wrong answer. The video that matched is now named under the playlist
// name, with the matched run marked. Round 5562.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, errors, boot }) => {
  await p.evaluate(() => {
    const now = Date.now();
    const mk = (id, t, secs) => ({ id, title: t, ts: now - secs * 1000, dur: secs });
    localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], later: [], hist: [], favs: [] }));
    localStorage.setItem('vp-playlists.v1', JSON.stringify([
      { name: 'Epsilon list', items: [mk('eeeeeeeeee1', 'Inside zebra', 20), mk('eeeeeeeeee2', 'Another one', 30)] },
      { name: 'Zebra list', items: [mk('ffffffffff1', 'Something else', 40)] }
    ]));
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
  });
  await boot();
  await p.evaluate(() => {
    const sec = document.getElementById('library');
    if (sec && sec.classList.contains('sec-collapsed')) { const t = sec.querySelector('.sec-toggle'); if (t) t.click(); }
  });
  await p.waitForTimeout(400);

  const state = () => p.evaluate(() => {
    const rows = [...document.querySelectorAll('#plList > li')].filter(li => li.style.display !== 'none' && !li.querySelector('.lib-empty'));
    return rows.map(li => {
      const line = li.querySelector('.lib-plhit5562');
      const name = li.querySelector('.pl-name');
      return { name: name ? name.textContent : '', marks: name ? [...name.querySelectorAll('.lshl5558')].map(s => s.textContent) : [],
        line: line ? { text: line.textContent.trim(), marks: [...line.querySelectorAll('.lshl5558')].map(s => s.textContent) } : null };
    });
  });
  const type = async (v) => { await p.fill('#libSearch', v); await p.waitForTimeout(450); };

  await type('zebra');
  const rows = await state();
  assert.equal(rows.length, 2, 'both playlists come back (' + rows.map(r => r.name).join(' | ') + ')');
  const named = rows.find(r => r.name === 'Zebra list');
  const item = rows.find(r => r.name === 'Epsilon list');
  assert.deepEqual(named.marks, ['Zebra'], 'the playlist whose name matches marks its name');
  assert.equal(named.line, null, 'and needs no explanation line');
  assert.deepEqual(item.marks, [], 'the other playlist has no mark in its name');
  assert.ok(item.line, 'so it says what matched');
  assert.equal(item.line.text, 'Found in: Inside zebra', 'naming the video that matched (' + item.line.text + ')');
  assert.deepEqual(item.line.marks, ['zebra'], 'with the matched run marked (' + item.line.marks.join(',') + ')');

  // clearing the box takes the line away
  await type('');
  const cleared = await p.evaluate(() => document.querySelectorAll('#plList .lib-plhit5562').length);
  assert.equal(cleared, 0, 'no line is left behind');

  assert.deepEqual(errors, []);
  console.log('PASS a playlist row names the video that matched');
});
