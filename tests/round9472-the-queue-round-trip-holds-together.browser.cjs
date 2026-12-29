// Round 9472: the queue's own round trip, held together in one place. Tonight's rounds each fixed one link of it -
// 9459 (a comma in a title survives the .m3u), 9469 (the import reads the titles both files carry), 9470 (a long file
// keeps every title across the chunk cut), 9471 (the links a full queue keeps carry theirs). Each has its own test;
// this one walks the whole trip so a later change to either writer or the reader fails here first, with the file and
// the row that disagree named in the message.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  const rows = [
    { id: 'dQw4w9WgXcQ', title: 'Plain title' },
    { id: '9bZkp7q19f0', title: 'Comma, inside, a title' },
    { id: 'kJQP7kiw5Fk', title: 'Quote "inside" a title' },
  ];
  const seed = () => p.evaluate(r => {
    localStorage.setItem('vp-library.v1', JSON.stringify({ queue: r, favs: [], hist: [], later: [] }));
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
  }, rows);
  const grab = async id => {
    await p.evaluate(() => { window.__last9472 = null; if (!window.__p9472) { window.__p9472 = 1; const o = URL.createObjectURL.bind(URL); URL.createObjectURL = function (b) { try { b.text().then(t => { window.__last9472 = t; }); } catch (e) {} return o(b); }; } });
    await p.evaluate(i => document.getElementById(i).click(), id);
    await p.waitForFunction(() => window.__last9472 !== null, null, { timeout: 20000 });
    return p.evaluate(() => window.__last9472);
  };
  const clearQueue = () => p.evaluate(() => { const l = JSON.parse(localStorage.getItem('vp-library.v1')); l.queue = []; localStorage.setItem('vp-library.v1', JSON.stringify(l)); });
  const importFile = async (text, name, type) => {
    await p.evaluate(([t, n, ty]) => {
      const dt = new DataTransfer();
      dt.items.add(new File([t], n, { type: ty }));
      const inp = document.getElementById('queueTxtFile');
      inp.files = dt.files;
      inp.dispatchEvent(new Event('change', { bubbles: true }));
    }, [text, name, type]);
    await p.waitForTimeout(2500);
    return p.evaluate(() => JSON.parse(localStorage.getItem('vp-library.v1') || '{}').queue.map(x => ({ id: x.id, title: x.title })));
  };

  await seed();
  await boot();
  const txt = await grab('queueTxtBtn');
  const m3u = await grab('queueM3uBtn300');

  // The files carry what the rows say, including the comma and the quote.
  assert.match(txt, /2\. Comma, inside, a title/, 'the text file keeps the comma: ' + JSON.stringify(txt.slice(0, 160)));
  assert.match(m3u, /#EXTINF:-1,Comma, inside, a title/, 'the .m3u keeps the comma after its own: ' + JSON.stringify(m3u.slice(0, 200)));
  assert.match(m3u, /#EXTINF:-1,Quote "inside" a title/, 'and the quote: ' + JSON.stringify(m3u.slice(0, 260)));

  for (const [text, name, type] of [[txt, 'video-player-queue.txt', 'text/plain'], [m3u, 'video-player-queue.m3u', 'audio/x-mpegurl']]) {
    await clearQueue();
    await boot();
    const back = await importFile(text, name, type);
    assert.deepEqual(back.map(x => x.id), rows.map(x => x.id), name + ' comes back with the same links in the same order: ' + JSON.stringify(back));
    assert.deepEqual(back.map(x => x.title), rows.map(x => x.title), name + ' comes back with the titles it carried: ' + JSON.stringify(back));
  }
  assert.deepEqual(errors, []);
  console.log('PASS the queue round trip holds: both files carry the titles, and both come back with the same links, order and titles');
}).catch(error => { console.error(error); process.exitCode = 1; });
