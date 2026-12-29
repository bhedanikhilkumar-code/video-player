// Run: node tests/round14735-a-full-list-says-how-to-bring-the-rest-in.browser.cjs
// Round 14735 (w14, import skip accounting): every cap sentence says why a row did not come in and how many - "Not added
// because the queue is full at 50: 13." - and the person was left there. This pins the route the app's own rule implies:
// one line saying a row has to be removed and the file imported again, present when a cap dropped rows and absent when
// nothing was capped. Unreadable rows get no route, because there is none to give.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  await p.evaluate(() => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], favs: [], later: [], hist: [] }));
  });
  await boot();
  await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 });
  await p.evaluate(() => { window.vpConfirm = async () => true; });
  async function importFile(rows, name) {
    const file = { app: 'hd-video-player', version: 2, exportedAt: new Date().toISOString(), queue: rows, favourites: [], later: [], playlists: [] };
    await p.evaluate(() => { const m = document.getElementById('libBackupMsg'); if (m) m.textContent = ''; });
    await p.locator('#libImportFile').setInputFiles({ name: name, mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(file), 'utf8') });
    await p.waitForFunction(() => /Imported/.test((document.getElementById('libBackupMsg') || {}).textContent || ''), null, { timeout: 20000 });
    return await p.evaluate(() => ((document.getElementById('libBackupMsg') || {}).textContent || '').replace(/\s+/g, ' ').trim());
  }
  const many = []; for (let i = 0; i < 60; i++) many.push({ id: 'g' + String(i).padStart(10, '0'), title: 'G' + i });
  const capped = await importFile(many, 'many.json');
  assert.match(capped, /Not added because the queue is full at 50: 10\./, 'the cap sentence is still there: ' + JSON.stringify(capped));
  assert.match(capped, /Remove a row from that list and import the file again/, 'and the route is named: ' + JSON.stringify(capped));
  // a fresh device with room: the first import filled the queue to its cap, so the second case starts from empty
  await p.evaluate(() => { localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], favs: [], later: [], hist: [] })); });
  await p.reload({ waitUntil: 'domcontentloaded' });
  await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 });
  await p.evaluate(() => { window.vpConfirm = async () => true; });
  const few = [{ id: 'hhhhhhhhhh1', title: 'H one' }];
  const plain = await importFile(few, 'few.json');
  assert.match(plain, /Imported 1 queued/, 'the small import lands: ' + JSON.stringify(plain));
  assert.doesNotMatch(plain, /Remove a row from that list/, 'and a list with room gets no route line: ' + JSON.stringify(plain));
});
