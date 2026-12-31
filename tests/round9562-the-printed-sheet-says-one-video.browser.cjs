// Round 9562 (w2): the printed sheet says "1 video", not "1 videos".
//
// The sheet's heading for each list read "<list> - <n> videos" whatever n was, so a list holding one video printed
// "Favourites - 1 videos" - on the page a person keeps or hands to someone. The app already has both forms.
const assert = require('node:assert/strict');

require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await boot();
  await p.evaluate(() => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-library.v1', JSON.stringify({
      favs: [{ id: 'dQw4w9WgXcQ', title: 'A video' }],
      later: [{ id: 'aaaaaaaaaaa', title: 'Another' }, { id: 'bbbbbbbbbbb', title: 'And another' }],
      queue: [], hist: [],
    }));
  });
  await boot();
  await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 });
  await p.evaluate(() => { const c = document.getElementById('printCard'); if (c) c.open = true; });
  await p.waitForTimeout(700);

  const built = await p.evaluate(() => window.__vpPrintBuild && window.__vpPrintBuild());
  await p.waitForTimeout(300);
  assert.equal(built, 2, 'two lists are on the sheet');

  const heads = () => p.evaluate(() => [].map.call(document.querySelectorAll('#printSheet h2'), (h) => (h.textContent || '').replace(/\s+/g, ' ').trim()));
  const list = await heads();
  assert.deepEqual(list, ['Favourites - 1 video', 'Watch later - 2 videos'], 'one video is singular and two are plural: ' + JSON.stringify(list));

  // And the rows still carry the video and its link.
  const body = await p.evaluate(() => (document.getElementById('printSheet') || {}).textContent.replace(/\s+/g, ' ').trim());
  assert.match(body, /A video/, 'the video is on the sheet');
  assert.match(body, /https:\/\/youtu\.be\/dQw4w9WgXcQ/, 'with its link');

  assert.deepEqual(errors, []);
  console.log('PASS the printed sheet says one video, and two videos');
}).catch((e) => { console.error(e); process.exitCode = 1; });
