// Round 14534 (w12): a save in one tab must not move the queue place the other tab is on.
const path = require('node:path');
const assert = require('node:assert/strict');
const harness = require('./round538-harness.cjs');
const fake = require('./fake-player-iframe.cjs');
process.chdir(path.resolve(__dirname, '..'));
const A = 'aaaaaaaaaaa', B = 'bbbbbbbbbbb', G = 'ggggggggggg';
const ready = async (q, idx) => {
  await q.waitForFunction(() => window.__vpMainOk325, null, { timeout: 60000 });
  await q.locator('#queueList .lib-open').nth(idx).evaluate(b => b.click());
  await q.waitForTimeout(400);
};
const qcur = q => q.evaluate(() => { try { return JSON.parse(localStorage.getItem('vp-library.v1') || '{}').qcur || null; } catch (e) { return null; } });
(async () => {
  await harness(async ({ p, c, origin }) => {
    await fake.install(p);
    const b = await c.newPage();
    await fake.install(b);
    await b.addInitScript(({ A, B, G }) => {
      if (location.protocol !== 'http:' || sessionStorage.getItem('round14534')) return;
      sessionStorage.setItem('round14534', '1');
      localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [{ id: A, title: 'Alpha' }, { id: B, title: 'Beta' }, { id: G, title: 'Gamma' }], hist: [], favs: [], later: [] }));
    }, { A, B, G });
    await b.goto(origin, { waitUntil: 'domcontentloaded' });
    await Promise.all([ready(p, 0), ready(b, 1)]);
    await p.waitForTimeout(600);
    assert.equal(await qcur(p), B, 'the queue place is the row the last tab opened');
    await p.locator('#favBtn').evaluate(el => el.click());
    await p.waitForTimeout(600);
    assert.equal(await qcur(p), B, 'a favourite in the other tab must not move the queue place');
    await p.locator('#queueList .lib-open').nth(2).evaluate(el => el.click());
    await p.waitForTimeout(600);
    assert.equal(await qcur(p), G, 'opening another row in this tab still writes the place');
    await b.locator('#favBtn').evaluate(el => el.click());
    await p.waitForTimeout(600);
    assert.equal(await qcur(p), G, 'a save in the tab that did not move must keep the place');
  });
})().catch(e => { console.error('FAIL', e && e.message); process.exit(1); });
