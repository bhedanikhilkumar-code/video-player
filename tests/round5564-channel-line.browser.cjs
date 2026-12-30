// channel:name filters the library by the channel the app has learned for each video. The row
// does show that channel under its title, but the search never marked it, so the one word that
// explained the row was left plain. The matched run in the channel line is now marked too.
// Round 5564.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, errors, boot }) => {
  await p.evaluate(() => {
    const now = Date.now();
    localStorage.setItem('vp-library.v1', JSON.stringify({
      queue: [], hist: [],
      later: [],
      favs: [{ id: 'ddddddddd01', title: 'Exam prep', ts: now - 60000, dur: 240 }]
    }));
    localStorage.setItem('vp-chanmap.v1', JSON.stringify({ ddddddddd01: 'Physics Wallah' }));
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
  });
  await boot();
  await p.evaluate(() => {
    const sec = document.getElementById('library');
    if (sec && sec.classList.contains('sec-collapsed')) { const t = sec.querySelector('.sec-toggle'); if (t) t.click(); }
  });
  await p.waitForTimeout(400);

  const rows = () => p.evaluate(() => {
    const out = [];
    document.querySelectorAll('#favList > li').forEach(li => {
      if (li.querySelector('.lib-empty') || li.style.display === 'none') return;
      const chan = li.querySelector('.later-chan468');
      out.push({
        title: li.textContent.trim().slice(0, 12),
        line: chan ? chan.textContent.trim() : '',
        marked: chan ? [...chan.querySelectorAll('.lshl5558')].map(m => m.textContent) : [],
        lines: li.querySelectorAll('.lib-chanhit5564').length
      });
    });
    return out;
  });
  const type = async (v) => { await p.fill('#libSearch', v); await p.waitForTimeout(450); };

  await type('exam');
  const plain = await rows();
  assert.equal(plain.length, 1, 'a title match still shows the row (' + JSON.stringify(plain) + ')');
  assert.equal(plain[0].line, 'Physics Wallah', 'the row already names its channel');
  assert.deepEqual(plain[0].marked, [], 'a search with no channel: filter marks nothing in it');

  await type('channel:physics');
  const ch = await rows();
  assert.equal(ch.length, 1, 'channel:physics finds the row (' + JSON.stringify(ch) + ')');
  assert.equal(ch[0].line, 'Physics Wallah', 'the channel line still reads the same (' + ch[0].line + ')');
  assert.deepEqual(ch[0].marked, ['Physics'], 'the matched run inside the channel name is marked');
  assert.equal(ch[0].lines, 0, 'no second copy of the channel is added to the row');

  await type('-channel:physics');
  assert.deepEqual(await rows(), [], 'excluding the channel still drops the row');

  await type('exam');
  assert.deepEqual((await rows())[0].marked, [], 'clearing the channel: filter removes the mark again');

  assert.deepEqual(errors, []);
  console.log('PASS a channel: match marks the channel on the row');
});
