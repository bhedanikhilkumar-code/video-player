/* Round %NUM% (w31): a bulk import does not hand every list row an inline style for a ripple nobody sees.
   The library's cascade decorates the first twelve rows of a list with --ci (the animation index) and takes it off again.
   On a restore of thousands of rows that is invisible work on every fill, and it left a --ci inline style on the rows of
   every list. The import now raises one flag for a file over 50 rows and the cascade stands down for its fills.

   Deterministic shape, not a stopwatch: after a 10,000-row import no library row carries a style attribute. Base: 48.
   The rows themselves must all still be there, and the summary must still say 10,000 - a faster import that dropped rows
   would be the worse lie. A loose 4,000 ms ceiling sits alongside as a sanity bound, not as the claim (this guard's own run measured 2,688 ms). */
const assert = require('node:assert/strict');

require('./round538-harness.cjs')(async ({ p, errors }) => {
  await p.evaluate(() => { window.vpConfirm = async () => true; });
  const rows = (n, prefix, t0) => Array.from({ length: n }, (_, i) => ({ id: prefix + String(i).padStart(10, '0'), title: 'Row ' + i + ' with a title worth searching for', ts: t0 + i * 1000 }));
  const N = 10000;
  const backup = { app: 'hd-video-player', version: 2, exportedAt: new Date().toISOString(),
    queue: rows(50, 'q', 1700000000000), favourites: rows(N, 'f', 1700000000000), later: rows(50, 'l', 1700000000000), history: rows(20, 'h', 1700000000000) };

  await p.evaluate(() => { window.__t0 = performance.now(); });
  await p.locator('#libImportFile').setInputFiles({ name: 'b.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(backup)) });
  await p.waitForFunction(() => { const e = document.getElementById('libBackupMsg'); return e && /Imported|Nothing new/.test(e.textContent); }, null, { timeout: 120000 });
  await p.waitForTimeout(1600);
  const got = await p.evaluate(() => {
    const lis = Array.from(document.querySelectorAll('li.lib-item'));
    const styledOne = lis.find((li) => li.hasAttribute('style'));
    return { rows: lis.length, styled: lis.filter((li) => li.hasAttribute('style')).length,
      sample: styledOne ? styledOne.getAttribute('style') : null,
      ms: Math.round(performance.now() - window.__t0),
      msg: ((document.getElementById('libBackupMsg') || {}).textContent || '').slice(0, 220),
      store: (() => { try { return (JSON.parse(localStorage.getItem('vp-library.v1') || '{}').favs || []).length; } catch (e) { return -1; } })() };
  });
  assert.ok(got.rows > 100, 'the library drew only ' + got.rows + ' rows after a ' + N + '-row import');
  assert.equal(got.styled, 0, got.styled + ' library rows carry an inline style after the import (the base carried 48), e.g. ' + JSON.stringify(got.sample));
  assert.equal(got.store, N, 'the store holds ' + got.store + ' favourites, not ' + N);
  assert.ok(new RegExp('Imported 50 queued, ' + N + ' favourites').test(got.msg), 'the summary does not say ' + N + ' favourites: ' + got.msg);
  assert.ok(got.ms < 4000, 'the ' + N + '-row import took ' + got.ms + ' ms');
  assert.deepEqual(errors, []);
  console.log('PASS a ' + N + '-row import left ' + got.styled + ' rows with an inline style (base 48) in ' + got.ms + ' ms, and the store holds all ' + got.store);
}).catch((e) => { console.error(e); process.exitCode = 1; });
