// Round PENDING (worker 19), driven: another tab leaves the bin store unreadable. The listener empties this tab's bin, and the
// next save writes that empty list over the unreadable bytes - which nothing had kept. The listener now copies them first, the
// way the channels listener does.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, c, boot, origin }) => {
  await boot();
  await p.evaluate(() => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-library.v1', JSON.stringify({ hist: [], favs: [{ id: 'ffffffffff1', title: 'F1' }], later: [], queue: [], qcur: null }));
    localStorage.setItem('vp-bin.v1', JSON.stringify([{ list: 'favs', item: { id: 'ffffffffff1', title: 'F1' }, at: Date.now() }]));
  });
  await p.reload();
  await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 });
  await p.waitForTimeout(600);

  const B = await c.newPage();
  B.on('pageerror', () => {});
  await B.goto(origin + '/?cb=bindmg', { waitUntil: 'domcontentloaded', timeout: 60000 });
  await B.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 });
  await B.waitForTimeout(600);

  // the other tab leaves a truncated value behind
  const damaged = '{"list":"favs","item":{"id":"ffffffff';
  await B.evaluate((raw) => { localStorage.setItem('vp-bin.v1', raw); }, damaged);
  await p.waitForTimeout(900);

  const state = await p.evaluate(() => ({
    store: localStorage.getItem('vp-bin.v1'),
    kept: localStorage.getItem('vp-corrupt-vp-bin.v1')
  }));
  console.log('store now:', JSON.stringify(state.store).slice(0, 60), '| kept:', JSON.stringify(state.kept).slice(0, 60));
  assert.equal(state.store, damaged, 'the unreadable bytes are still where the other tab left them: ' + JSON.stringify(state));
  assert.equal(state.kept, damaged, 'and a copy of them is kept before anything can replace them: ' + JSON.stringify(state));

  // and the copy is what makes the next save safe: the bin writes its own list and the damaged bytes are still recoverable
  await p.evaluate(() => {
    const b = document.querySelector('#binBtn'); if (b) b.click();
  });
  await p.waitForTimeout(400);
  await p.evaluate(() => {
    const list = document.querySelector('#binList');
    const row = list && list.querySelector('.bin-row');
    if (row) return;
  });
  const after = await p.evaluate(() => ({ kept: localStorage.getItem('vp-corrupt-vp-bin.v1') }));
  assert.equal(after.kept, damaged, 'the copy survives: ' + JSON.stringify(after));
  await B.close();
  console.log('PASS the bin keeps the bytes another tab broke');
}).catch((e) => { console.error(e); process.exitCode = 1; });
