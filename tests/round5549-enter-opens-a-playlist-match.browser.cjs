// Enter-opens-first-match (round 212 new 5) walked the queue, Watch later, the Archived
// shelf, favourites, history and Continue watching - but never the saved playlists. When a
// playlist was the only thing the search found, the summary counted it ("· Playlists 1")
// and Enter answered "No match to open." over the row sitting on screen.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, errors, boot }) => {
  await p.evaluate(() => {
    const now = Date.now();
    const mk = (id, t, secs) => ({ id, title: t, ts: now - secs * 1000, dur: secs });
    localStorage.setItem('vp-library.v1', JSON.stringify({
      queue: [mk('aaaaaaaaaa1', 'Alpha one', 10)], favs: [], later: [], hist: []
    }));
    localStorage.setItem('vp-playlists.v1', JSON.stringify([{ name: 'Zebra list', items: [mk('eeeeeeeeee1', 'Inside zebra', 20)] }]));
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
  });
  await boot();
  await p.evaluate(() => {
    const sec = document.getElementById('library');
    if (sec && sec.classList.contains('sec-collapsed')) { const t = sec.querySelector('.sec-toggle'); if (t) t.click(); }
  });
  await p.waitForTimeout(300);

  const msg = () => p.evaluate(() => document.getElementById('libSearchMsg').textContent.trim());
  const toast = () => p.evaluate(() => { const t = document.getElementById('vpToast'); return t ? t.textContent.trim() : ''; });
  const queueIds = () => p.evaluate(() => (JSON.parse(localStorage.getItem('vp-library.v1') || '{}').queue || []).map(x => x.id));

  // A queue row still wins, as before.
  await p.fill('#libSearch', 'alpha');
  await p.waitForTimeout(350);
  await p.keyboard.press('Enter');
  await p.waitForTimeout(500);
  assert.match(await toast(), /Opened the first match/, 'a queue match still opens first (' + await toast() + ')');
  assert.deepEqual(await queueIds(), ['aaaaaaaaaa1'], 'and playing it leaves the queue as it was');

  // A playlist as the only match.
  await p.fill('#libSearch', 'zebra');
  await p.waitForTimeout(350);
  assert.match(await msg(), /Playlists 1/, 'the summary counts the playlist match (' + await msg() + ')');
  const plRows = await p.evaluate(() => [...document.getElementById('plList').children]
    .filter(li => li.style.display !== 'none').length);
  assert.equal(plRows, 1, 'and the playlist row is on screen');

  await p.keyboard.press('Enter');
  await p.waitForTimeout(600);
  const said = await toast();
  assert.notEqual(said, 'No match to open.', 'Enter does not deny the playlist match that is on screen');
  assert.deepEqual(await queueIds(), ['eeeeeeeeee1'], 'Enter played the matching playlist, so the queue holds its video (' + JSON.stringify(await queueIds()) + ')');
  assert.match(said, /Zebra list/, 'and the note names the playlist it started (' + said + ')');

  assert.deepEqual(errors, []);
  console.log('PASS Enter opens a playlist match instead of saying nothing matched');
});
