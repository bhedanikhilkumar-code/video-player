// Run: node tests/round7665-queue-size-is-not-an-added-count.browser.cjs
// Round 7665: queueing the playing video with E said "Added to the queue (13)" when the queue held 13 after adding
// one - the same "(N)" shape the playlist pick uses to mean "N added", so one video added to a queue of 12 read as
// thirteen. The queue size is spelled out now.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await p.evaluate(() => {
    localStorage.setItem('vp-library.v1', JSON.stringify({
      queue: [{ id: 'qqq00000001', title: 'one' }, { id: 'qqq00000002', title: 'two' }], favs: [], later: [], hist: []
    }));
  });
  await boot();
  await p.locator('#linkInput').fill('dQw4w9WgXcQ');
  await p.locator('#loadBtn').click();
  await p.waitForTimeout(800);
  const playing = await p.evaluate(() => { try { return !!window.__vpCurId || !!document.querySelector('#lpVideo'); } catch (e) { return false; } });
  await p.locator('body').click({ position: { x: 5, y: 5 } }).catch(() => {});
  await p.keyboard.press('e');
  await p.waitForTimeout(500);
  const res = await p.evaluate(() => ({ toast: (document.getElementById('vpToast') || {}).textContent || '',
    queue: (() => { try { return JSON.parse(localStorage.getItem('vp-library.v1') || '{}').queue.length; } catch (e) { return -1; } })() }));
  assert.equal(res.queue, 3, 'one video was added to the queue of two; the queue held ' + res.queue + ' (playing=' + playing + ')');
  assert.match(res.toast, /Added to the queue · 3 in the queue/, 'the toast spells out the queue size; it said ' + JSON.stringify(res.toast));
  assert.ok(!/Added to the queue \(3\)/.test(res.toast), 'and never the added-count shape; it said ' + JSON.stringify(res.toast));
  for (const [lang, re_] of [['hi', /[\u0900-\u097F]/], ['gu', /[\u0A80-\u0AFF]/]]) {
    await p.click('#langBtn');
    await p.waitForFunction(() => document.getElementById('langBtn').getAttribute('aria-busy') === 'false', null, { timeout: 60000 });
    assert.equal(await p.evaluate(() => document.documentElement.lang), lang);
    const t = await p.evaluate(() => window.T('{n} in the queue'));
    assert.match(t, re_, 'the queue-size sentence a ' + lang + ' reader sees: ' + JSON.stringify(t));
    assert.ok(/\{n\}/.test(t), 'and it still takes the count in ' + lang + ': ' + JSON.stringify(t));
  }
  assert.deepEqual(errors, []);
  console.log('PASS queueing one video says how big the queue is, not how many were added');
}).catch(e => { console.error(e); process.exitCode = 1; });
