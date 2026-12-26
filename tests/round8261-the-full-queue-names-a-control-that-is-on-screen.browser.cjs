// Round 8261: the full-queue sentence said "Clear finished items first", but that chip only exists when something is done
// or failed (qClearFinRender) - and twenty pending items is the ordinary way to fill the queue. The sentence now names a
// control that is on screen in the state that prints it: the plain remove when nothing is finished, the finished-clear
// when something is. The test measures both states through the app's own door - Queue all, twenty links - and requires
// the sentence and the button to agree in each.
const assert = require('node:assert/strict');
const API = 'https://vp-downloader.onrender.com';
const link = (i) => 'https://example.com/video-' + i + '.mp4';
const many = (from, to) => { const a = []; for (let i = from; i <= to; i++) a.push(link(i)); return a.join(' '); };
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  const openDl = async () => {
    if (await p.locator('#dl').evaluate((e) => e.classList.contains('sec-collapsed'))) await p.locator('#dl .sec-toggle').click();
  };
  const queue = async (links) => { await p.fill('#dlUrl', links); await p.locator('#dlQAllBtn').click(); await p.waitForTimeout(400); };
  const ask = async (one) => {
    await queue(one);
    return p.evaluate(() => ({
      msg: (document.getElementById('dlError') || {}).textContent || '',
      clearFinVisible: !(document.getElementById('dlQClearFin') || {}).hidden,
      rows: document.querySelectorAll('#dlQWrap .dl-q-item').length
    }));
  };

  // state 1: nothing finished - the first download hangs at the server, the rest wait, so Clear finished is not on screen
  await p.route(API + '/**', () => new Promise(() => {}));
  await boot();
  await openDl();
  await queue(many(1, 20));
  const pending = await ask(link(21));
  assert.equal(pending.rows, 20, 'the queue holds twenty: ' + pending.rows);
  assert.equal(pending.clearFinVisible, false, 'nothing is finished, so Clear finished is not on screen: ' + JSON.stringify(pending));
  assert.match(pending.msg, /Remove an item to make room/, 'so the sentence names a control that is there: ' + JSON.stringify(pending.msg));

  // state 2: one failed - the first task is answered with an error by the test's own stub, everything after it hangs,
  // so the queue holds one failed row and nineteen pending ones. Clear finished is on screen now, so the sentence may
  // name it. An error answer is used rather than a finished download because it needs no file link and no navigation.
  await p.unroute(API + '/**');
  let first = true;
  await p.route(API + '/**', (route) => {
    if (/\/tasks$/.test(route.request().url()) && first) { first = false; return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ error: { code: 'extract_failed' } }) }); }
    return new Promise(() => {});
  });
  // Round 922 persists a queue that is still waiting or running, so state 1's twenty hanging rows came back on
  // the reload above and the queue was already full before this state queued anything: qAdd refused every link,
  // no task was ever posted, and the error answer below went unused. The fixture starts this state from an empty
  // queue, which is the state the second half of the round is about.
  await p.evaluate(() => localStorage.removeItem('vp-dl-queue.v1'));
  await boot();
  await openDl();
  await queue(many(1, 20));
  await p.waitForTimeout(800);
  const failed = await ask(link(21));
  assert.equal(failed.clearFinVisible, true, 'a failed row puts Clear finished on screen: ' + JSON.stringify(failed));
  assert.match(failed.msg, /Clear finished items first/, 'and the sentence names it: ' + JSON.stringify(failed.msg));
  assert.deepEqual(errors, []);
  console.log('PASS the full-queue sentence names a control that is on screen in both states');
}).catch(e => { console.error(e); process.exitCode = 1; });
