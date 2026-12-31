// Run: node tests/round8201-storage-check-follows-the-data.browser.cjs
// Round 8201: the Storage check panel measured the device once, when it was opened, and never again - clear a big list
// while it is open and it kept showing the space that list no longer takes. It now re-measures while it is open.
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  const assert = require('node:assert/strict');
  await boot();
  const line = () => p.evaluate(() => { const ps = Array.from(document.querySelectorAll('p')).filter(x => /Used by this app/.test(x.textContent || '')); return ps.length ? ps[ps.length - 1].textContent : ''; });
  const kb = async () => { const t = await line(); const m = /([\d.]+)\s*(KB|MB)/.exec(t); return m ? Number(m[1]) * (m[2] === 'MB' ? 1024 : 1) : -1; };
  const rows = () => p.evaluate(() => Array.from(document.querySelectorAll('.bin-row')).map(r => (r.textContent || '').trim()));
  // a library big enough that its size is visible in the panel
  const favs = []; for (let i = 0; i < 200; i++) favs.push({ id: ('f' + i).padEnd(11, 'x'), title: 'Favourite video number ' + i + ' with a title long enough to take space' });
  await p.evaluate((f) => localStorage.setItem('vp-library.v1', JSON.stringify({ hist: [], queue: [], later: [], favs: f })), favs);
  await p.reload({ waitUntil: 'domcontentloaded' });
  await p.waitForFunction(() => window.__vpMainOk325);
  await p.waitForTimeout(400);
  await p.evaluate(() => { window.vpConfirm = async () => true; Array.from(document.querySelectorAll('button')).find(x => /Storage check/.test(x.textContent || '')).click(); });
  await p.waitForTimeout(400);
  const before = await kb();
  assert.ok(before > 0, 'the panel measured the device: ' + JSON.stringify(await line()));
  assert.ok((await rows()).some(r => /Library/.test(r)), 'the library is one of the biggest items: ' + JSON.stringify(await rows()));
  // clear the favourites while the panel is open
  await p.evaluate(() => document.getElementById('favClearBtn').click());
  await p.waitForTimeout(600);
  assert.equal(await p.evaluate(() => (JSON.parse(localStorage.getItem('vp-library.v1') || '{}').favs || []).length), 0, 'the favourites are gone from the store');
  const after = await kb();
  assert.ok(after > 0 && after < before, 'the panel re-measured and shows less space after the clear: ' + JSON.stringify(await line()) + ' (was ' + before + ')');
  assert.deepEqual(errors, []);
  console.log('PASS the storage check follows the data while it is open');
}).catch(e => { console.error(e); process.exitCode = 1; });
