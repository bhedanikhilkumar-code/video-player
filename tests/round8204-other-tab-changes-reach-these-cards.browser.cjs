// Run: node tests/round8204-other-tab-changes-reach-these-cards.browser.cjs
// Round 8204: 8201 and 8202 both claimed "and on another tab's storage change", and neither test opened a second tab,
// so the claim was untested. This is the guard for that source, for the two cards that read the store themselves: a
// second page in the same profile writes the library and the shelf, and the first page's storage panel and export card
// follow without a reload. The backup reminder is deliberately not covered here: it counts the in-memory library, and
// a write from another tab does not enter this tab's memory until this tab next saves, which is a separate lead.
require('./round538-harness.cjs')(async ({ p, c, boot, errors, origin }) => {
  const assert = require('node:assert/strict');
  await boot();
  // a second tab on the same origin and the same storage
  const other = await c.newPage();
  other.on('pageerror', e => errors.push('other: ' + e.message));
  await other.goto(origin + '/?cb=tab2', { waitUntil: 'domcontentloaded' });
  await other.waitForFunction(() => window.__vpMainOk325);

  // 1) the library is seeded from the other tab so the panel has something to lose
  await other.evaluate(() => {
    localStorage.removeItem('vp-backup-last.v1');
    const favs = []; for (let i = 0; i < 200; i++) favs.push({ id: ('f' + i).padEnd(11, 'x'), title: 'Favourite video number ' + i + ' with a title long enough to take space' });
    localStorage.setItem('vp-library.v1', JSON.stringify({ hist: [], queue: [], later: [], favs }));
  });
  await p.waitForTimeout(600);
  // 2) the storage panel re-measures when the other tab empties the library
  await p.evaluate(() => { Array.from(document.querySelectorAll('button')).find(b => /Storage check/.test(b.textContent || '')).click(); });
  await p.waitForTimeout(300);
  const sizeOf = () => p.evaluate(() => { const t = Array.from(document.querySelectorAll('p')).filter(x => /Used by this app/.test(x.textContent || '')).pop(); const m = /([\d.]+)\s*(KB|MB)/.exec((t && t.textContent) || ''); return m ? Number(m[1]) * (m[2] === 'MB' ? 1024 : 1) : -1; });
  const before = await sizeOf();
  assert.ok(before > 0, 'the panel measured the device: ' + before);
  await other.evaluate(() => { localStorage.setItem('vp-library.v1', JSON.stringify({ hist: [], queue: [], later: [], favs: [] })); });
  await p.waitForTimeout(700);
  const after = await sizeOf();
  assert.ok(after > 0 && after < before, 'the panel follows the other tab: ' + after + ' (was ' + before + ')');

  // 3) the export card calls its saved-links selection out of date when the other tab changes the shelf
  await other.evaluate(() => { localStorage.setItem('vp-media-shelf346.v1', JSON.stringify([{ url: 'https://a.example/1.mp3', name: 'one' }, { url: 'https://a.example/2.mp3', name: 'two' }])); });
  await p.waitForTimeout(600);
  await p.evaluate(() => { document.getElementById('mediaExport349').open = true; document.getElementById('mediaExportRefresh349').click(); });
  await p.waitForTimeout(300);
  const note = () => p.evaluate(() => (document.getElementById('mediaExportSnapshot349') || {}).textContent || '');
  assert.doesNotMatch(await note(), /changed since the selection/, 'a fresh selection carries no warning: ' + JSON.stringify(await note()));
  await other.evaluate(() => { localStorage.setItem('vp-media-shelf346.v1', JSON.stringify([{ url: 'https://a.example/1.mp3', name: 'one' }])); });
  await p.waitForTimeout(700);
  assert.match(await note(), /changed since the selection/, 'the export card follows the other tab too: ' + JSON.stringify(await note()));
  assert.deepEqual(errors, []);
  console.log('PASS another tab reaches the storage panel and the export card');
}).catch(e => { console.error(e); process.exitCode = 1; });
