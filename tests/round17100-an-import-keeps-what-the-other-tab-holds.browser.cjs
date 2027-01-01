// Round 99921 (w3): an import in one tab keeps the favourite and the name the other tab holds.
const fs = require('node:fs');
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot, errors, browser }) => {
  const ctx = p.context();
  await ctx.addInitScript(() => {
    try {
      if (sessionStorage.getItem('__seedi99921')) return;
      sessionStorage.setItem('__seedi99921', '1');
      localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', lowFxHinted: true }));
      localStorage.setItem('vp-tour.v1', '1');
      localStorage.setItem('vp-tips-off.v1', '1');
      localStorage.setItem('vp-library.v1', JSON.stringify({ hist: [], later: [], queue: [], favs: [{ id: 'F7AAAAAAAA1', title: 'Fav one', dur: 600, ts: Date.now() - 30000 }] }));
    } catch (e) {}
  });
  await boot();
  await p.waitForTimeout(1500);
  const other = await ctx.newPage();
  await other.goto(p.url(), { waitUntil: 'commit' });
  await other.waitForFunction(() => window.__vpMainOk325 === true, null, { timeout: 60000 });
  await other.waitForTimeout(1600);
  // the other tab names its row, so the import has to leave a different store alone too
  await other.evaluate(() => { const b = document.getElementById('lhFavs'); if (b) b.click(); });
  await other.waitForTimeout(600);
  await other.evaluate(() => { const row = document.querySelector('#favList > li');
    const b = row && [...row.querySelectorAll('button')].find(x => /Rename/i.test(x.getAttribute('aria-label') || '')); if (b) b.click(); });
  await other.waitForTimeout(600);
  await other.evaluate(() => { const c = document.querySelector('.vp-ask-card'); const i = c && c.querySelector('input');
    if (i) { i.focus(); i.value = 'Named in the other tab'; i.dispatchEvent(new Event('input', { bubbles: true })); }
    const s = c && [...c.querySelectorAll('button')].find(x => /save|ok|done/i.test(x.textContent || '')); if (s) s.click(); });
  await other.waitForTimeout(1300);
  const [download] = await Promise.all([p.waitForEvent('download', { timeout: 25000 }), p.click('#libExport')]);
  const file = JSON.parse(fs.readFileSync(await download.path(), 'utf8'));
  file.favourites = (file.favourites || []).concat([{ id: 'F8AAAAAAAA1', title: 'Fav two', dur: 300, ts: Date.now() - 10000 }]);
  await p.evaluate((text) => {
    const input = document.getElementById('libImportFile');
    const dt = new DataTransfer();
    dt.items.add(new File([text], 'backup.json', { type: 'application/json' }));
    input.files = dt.files;
    input.dispatchEvent(new Event('change', { bubbles: true }));
  }, JSON.stringify(file));
  await p.waitForTimeout(800);
  await p.evaluate(() => { const bg = document.getElementById('vpAskBg');
    const b = bg && Array.from(bg.querySelectorAll('button')).find(x => (x.textContent || '').trim() === 'Import'); if (b) b.click(); });
  await p.waitForTimeout(3000);
  const state = await p.evaluate(() => { const l = JSON.parse(localStorage.getItem('vp-library.v1') || '{}');
    const n = JSON.parse(localStorage.getItem('vp-prefs.v1') || '{}').customNames480 || {};
    return { favs: (l.favs || []).map(x => x.title), name: n.F7AAAAAAAA1 || null }; });
  assert.deepEqual(state.favs.slice().sort(), ['Fav one', 'Fav two'], 'the import adds to what the device held: ' + JSON.stringify(state.favs));
  assert.equal(state.name, 'Named in the other tab', 'and the name the other tab gave its row is untouched: ' + String(state.name));
  assert.deepEqual(errors, []);
  console.log('PASS an import in one tab keeps what the other tab holds');
}).catch(error => { console.error(error); process.exitCode = 1; });
