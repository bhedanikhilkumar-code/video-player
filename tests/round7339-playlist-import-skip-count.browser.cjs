// Import playlist (JSON) counted only the videos it kept: a file with a malformed row, a repeat, or
// more than 50 videos reported "with N videos" and never said how many rows it threw away. The .m3u
// reader in the same handler already counts its skips.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await p.evaluate(() => { localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], favs: [], later: [], hist: [] })); });
  await boot();
  await p.waitForFunction(() => window.__vpMainOk325);
  const file = {
    name: 'Mixed list',
    items: [
      { id: 'aa000000001', title: 'first video' },
      { id: 'bb000000002', title: 'second video' },
      { id: 'aa000000001', title: 'first video again' },
      { id: 'short', title: 'not a video id' },
      'garbage row'
    ]
  };
  await p.locator('#plImportFile').setInputFiles({ name: 'list.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(file)) });
  const msg = await p.evaluate(() => new Promise(resolve => {
    const seen = [];
    const iv = setInterval(() => { const el = document.getElementById('plMsg') || document.getElementById('plSay'); if (el && el.textContent) seen.push(el.textContent); }, 60);
    setTimeout(() => { clearInterval(iv); resolve(seen.join(' | ')); }, 900);
  }));
  assert.match(msg, /with 2 videos/, 'the two good videos are imported: ' + msg.slice(0, 240));
  assert.match(msg, /3 rows were not videos or were repeats - skipped/, 'the three skipped rows are named: ' + msg.slice(0, 240));
  const saved = await p.evaluate(() => JSON.parse(localStorage.getItem('vp-playlists.v1') || '[]'));
  const pl = saved.find(x => /Mixed list/.test(x.name)) || { items: [] };
  assert.equal(pl.items.length, 2, 'the playlist holds two videos, not a repeat: ' + JSON.stringify(pl.items.map(i => i.id)));
  assert.deepEqual(errors, []);
  console.log('PASS Import playlist names the rows it skipped and keeps no repeats');
}).catch(e => { console.error(e); process.exitCode = 1; });
