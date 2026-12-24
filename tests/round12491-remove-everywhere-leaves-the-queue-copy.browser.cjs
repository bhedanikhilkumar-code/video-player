// Run with: node tests/round12491-remove-everywhere-leaves-the-queue-copy.browser.cjs
//
// Round 12491 (lane 11, the "everywhere" controls). The Find dead videos card lists a saved video that no longer exists
// and offers one chip per row: "Remove everywhere", and its note says "Removed everywhere". It walks favourites, Watch
// later and the playlists - the three lists the card itself searched - and stops there, so the same dead video stays in
// the queue, in the archive and in history, and the note still says everywhere.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, errors }) => {
  await p.evaluate(() => {
    localStorage.setItem('vp-library.v1', JSON.stringify({
      queue: [{ id: 'dead0000001', title: 'Dead One' }],
      favs: [{ id: 'dead0000001', title: 'Dead One' }],
      later: [], hist: []
    }));
  });
  await p.reload({ waitUntil: 'load' });
  await p.waitForFunction(() => window.__vpMainOk325 === true, null, { timeout: 60000 });
  await p.waitForTimeout(900);

  // The card asks YouTube whether each saved video still exists; a 404 is the dead answer.
  await p.evaluate(() => { window.fetch = async () => ({ ok: false, status: 404, json: async () => ({}) }); });
  await p.click('#deadChkBtn328');
  await p.waitForTimeout(2000);

  const row = p.locator('#deadChkList328 .chip, #deadChkList328 button').filter({ hasText: /everywhere|हर जगह|બધ્ધેથી/i }).first();
  assert.ok(await row.count(), 'the dead row offers its Remove everywhere chip');
  await row.click();
  await p.waitForTimeout(1200);

  const after = await p.evaluate(() => {
    const lib = JSON.parse(localStorage.getItem('vp-library.v1') || '{}');
    const has = (l) => (l || []).some((x) => x && x.id === 'dead0000001');
    return { favs: has(lib.favs), queue: has(lib.queue) };
  });
  assert.equal(after.favs, false, 'the favourite copy goes: ' + JSON.stringify(after));
  assert.equal(after.queue, false, 'and the copy in the queue goes too, or the note cannot say everywhere: ' + JSON.stringify(after));

  assert.deepEqual(errors, []);
  console.log('round12491: Remove everywhere takes the dead video out of the queue as well');
}).catch((e) => { console.error('FAIL ' + String(e.message || e).split('\n')[0]); process.exit(1); });
