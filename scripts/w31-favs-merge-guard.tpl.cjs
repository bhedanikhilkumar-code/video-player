/* Round %NUM% (w31): the favourites merge asks a set instead of rescanning the list it is growing.
   The app keeps its own count of the rows a library lookup examines (round 12466), so this guard measures the work
   itself rather than a stopwatch: importing 10,000 favourites on the base examined 50,005,390 rows to answer 20,646
   lookups - the merge asked findIn(lib.favs, x.id) for every row it was about to add, over a list that grew to 10,000.
   Four rows examined per row imported is the ceiling: one pass to build the id set, and every row after that is a
   membership test. The base reads 5,000 rows per row (1,250x over); a box twice as slow reads the same count.

   Two more checks keep the speed honest: the summary still says 10,000 favourites and the store still holds them. A
   faster import that quietly dropped rows would be the worse lie. */
const assert = require('node:assert/strict');

require('./round538-harness.cjs')(async ({ p, errors }) => {
  await p.evaluate(() => { window.vpConfirm = async () => true; });
  const rows = (n, prefix, t0) => Array.from({ length: n }, (_, i) => ({ id: prefix + String(i).padStart(10, '0'), title: 'Row ' + i + ' with a title worth searching for', ts: t0 + i * 1000 }));
  const N = 10000;
  const backup = { app: 'hd-video-player', version: 2, exportedAt: new Date().toISOString(),
    queue: rows(50, 'q', 1700000000000), favourites: rows(N, 'f', 1700000000000), later: rows(50, 'l', 1700000000000), history: rows(20, 'h', 1700000000000) };

  await p.evaluate(() => { window.__vpFindInCount11368 = true; window.__vpFindInCalls11368 = 0; window.__vpFindInRows12466 = 0; window.__t0 = performance.now(); });
  await p.locator('#libImportFile').setInputFiles({ name: 'b.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(backup)) });
  await p.waitForFunction(() => { const e = document.getElementById('libBackupMsg'); return e && /Imported|Nothing new/.test(e.textContent); }, null, { timeout: 120000 });
  const got = await p.evaluate(() => ({
    rows: window.__vpFindInRows12466 || 0,
    calls: window.__vpFindInCalls11368 || 0,
    ms: Math.round(performance.now() - window.__t0),
    msg: ((document.getElementById('libBackupMsg') || {}).textContent || '').slice(0, 220),
    store: (() => { try { return JSON.parse(localStorage.getItem('vp-library.v1') || '{}').favs || []; } catch (e) { return []; } })(),
  }));

  assert.ok(got.rows <= N * 4, 'importing ' + N + ' favourites examined ' + got.rows + ' library rows to do it (' + got.calls + ' lookups), which is ' + Math.round(got.rows / N) + ' rows per row imported - the base examined 50,005,390');
  assert.ok(got.store.length === N, 'the store holds ' + got.store.length + ' favourites, not ' + N);
  assert.ok(new RegExp('Imported 50 queued, ' + N + ' favourites').test(got.msg), 'the summary does not say ' + N + ' favourites: ' + got.msg);
  assert.ok(got.ms < 3000, 'the ' + N + '-row import took ' + got.ms + ' ms');

  assert.deepEqual(errors, []);
  console.log('PASS a ' + N + '-row import examined ' + got.rows + ' library rows (' + Math.round(got.rows / N) + ' per row, base 5,000) in ' + got.ms + ' ms, and the store holds all ' + got.store.length);
}).catch((e) => { console.error(e); process.exitCode = 1; });
