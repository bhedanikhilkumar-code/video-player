// Round 8228: a playlist copied in keeps 50 videos and drops the rest without a word. The queue, Watch later,
// history, notes, channels, lyrics, the bin and the playlist list itself all report their caps; this one did not,
// so a person importing a 52-video playlist got a 50-video playlist and no sign of the two that were gone.
// The test imports one playlist of 52 readable videos and requires the playlist that lands to hold 50 and the
// restore line to report the two it had to leave behind, in the sentence the other lists already use.
const assert = require('node:assert/strict'), fs = require('node:fs');
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await boot();
  if (await p.locator('#library').evaluate(e => e.classList.contains('sec-collapsed'))) await p.locator('#library .sec-toggle').click();
  const [dl] = await Promise.all([p.waitForEvent('download'), p.locator('#libExport').click()]);
  const base = JSON.parse(fs.readFileSync(await dl.path(), 'utf8'));
  const ids = [];
  for (let i = 0; i < 52; i++) ids.push('pl8228' + String(i).padStart(5, '0'));
  const items = ids.map((id, i) => ({ id, title: 'video ' + i }));
  const file = Object.assign({}, base, { playlists: [{ name: 'Long 8228', items }] });

  await p.evaluate(() => { window.vpConfirm = function () { return Promise.resolve(true); }; });
  const loaded = p.waitForEvent('load').catch((e) => { throw new Error("round8228-a-playlist-reports-the-videos-its-cap-dropped: the page's load event never fired within its timeout - the state this guard reads comes after that load, so a timeout here is the finding, not a slow box: " + e.message); });
  await p.locator('#libImportFile').setInputFiles({ name: 'b.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(file)) });
  await p.waitForTimeout(2500);
  const ledger = await p.evaluate(() => (JSON.parse(localStorage.getItem('vp-lastrestore.v1') || 'null') || {}).text || '');
  assert.match(ledger, /Not added because the playlist holds 50 videos at most: 2\./, 'the restore says the two videos its 50-row cap dropped: ' + JSON.stringify(ledger));
  await loaded; await p.waitForFunction(() => window.__vpMainOk325);
  const kept = await p.evaluate(() => {
    var raw = JSON.parse(localStorage.getItem('vp-playlists.v1') || '[]');
    var arr = Array.isArray(raw) ? raw : (raw && Array.isArray(raw.list) ? raw.list : []);
    var one = arr.filter(function (q) { return q && q.name === 'Long 8228'; })[0];
    return one ? one.items.map(function (it) { return it.id; }) : null;
  });
  assert.ok(kept, 'the playlist landed');
  assert.equal(kept.length, 50, 'it holds the 50-row cap: ' + kept.length);
  assert.equal(kept[0], ids[0], 'and keeps the first video in order');
  assert.equal(kept[49], ids[49], 'up to the cap, not the last one');
  assert.deepEqual(errors, []);
  console.log('PASS an imported playlist reports the videos its 50-row cap left behind');
}).catch(e => { console.error(e); process.exitCode = 1; });
