// Round 9469: both files the queue card writes carry each video's own title - "1. Title" above the link in the text
// file, "#EXTINF:-1,Title" in the .m3u - and the import read only the links. A queue re-imported from the app's own
// file came back as bare ids until a fetch answered, and stayed bare for anything that could not be fetched.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  const seed = () => p.evaluate(() => {
    localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [{ id: 'dQw4w9WgXcQ', title: 'My own title' }, { id: '9bZkp7q19f0', title: 'Second title' }], favs: [], hist: [], later: [] }));
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
  });
  const grab = async id => {
    await p.evaluate(() => { window.__last9469 = null; if (!window.__p9469) { window.__p9469 = 1; const o = URL.createObjectURL.bind(URL); URL.createObjectURL = function (b) { try { b.text().then(t => { window.__last9469 = t; }); } catch (e) {} return o(b); }; } });
    await p.evaluate(i => document.getElementById(i).click(), id);
    await p.waitForFunction(() => window.__last9469 !== null, null, { timeout: 20000 });
    return p.evaluate(() => window.__last9469);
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
    return p.evaluate(() => JSON.parse(localStorage.getItem('vp-library.v1') || '{}').queue.map(x => x.title));
  };

  await seed();
  await boot();
  const txt = await grab('queueTxtBtn');
  const m3u = await grab('queueM3uBtn300');
  assert.match(txt, /1\. My own title/, 'the text file carries the title');
  assert.match(m3u, /#EXTINF:-1,My own title/, 'and so does the .m3u');

  await clearQueue();
  await boot();
  const fromTxt = await importFile(txt, 'video-player-queue.txt', 'text/plain');
  assert.deepEqual(fromTxt, ['My own title', 'Second title'], 'the text file comes back with its titles: ' + JSON.stringify(fromTxt));

  await clearQueue();
  await boot();
  const fromM3u = await importFile(m3u, 'video-player-queue.m3u', 'audio/x-mpegurl');
  assert.deepEqual(fromM3u, ['My own title', 'Second title'], 'the .m3u comes back with its titles: ' + JSON.stringify(fromM3u));

  // A pasted .m3u keeps them too, and a link with no title still lands rather than being skipped.
  await clearQueue();
  await boot();
  await p.evaluate(() => { document.getElementById('plPasteBox').value = '#EXTM3U\n#EXTINF:-1,Pasted title\nhttps://youtu.be/dQw4w9WgXcQ\nhttps://youtu.be/9bZkp7q19f0\n'; document.getElementById('plPasteAdd').click(); });
  await p.waitForTimeout(800);
  const pasted = await p.evaluate(() => JSON.parse(localStorage.getItem('vp-library.v1') || '{}').queue.map(x => x.title));
  assert.equal(pasted.length, 2, 'both links landed: ' + JSON.stringify(pasted));
  assert.equal(pasted[0], 'Pasted title', 'the pasted title is kept: ' + JSON.stringify(pasted));
  assert.deepEqual(errors, []);
  console.log('PASS the queue import keeps the titles both files carry, and a link with no title still lands');
}).catch(error => { console.error(error); process.exitCode = 1; });
