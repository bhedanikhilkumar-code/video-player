// Round 15517 (w12): a second page in the same run gets the same room reload got.
//
// Measured on this box while a landing ran: round8920-a-pack-link-says-which-failure-it-was opens one page per pack link it
// tries, and its second page died on "page.goto: Timeout 8000ms exceeded" - playwright's default, which reload stopped using in
// round9625 when a reload was given 60 seconds for the same reason. A goto is the same page boot a reload is, so a guard that
// opens two pages was measuring the box's load rather than the app.
//
// The measurement is a page the harness itself holds open for twelve seconds: with the eight-second default the goto throws
// before the page arrives, with the room it has now the same call returns the page and the clock says it took longer than eight
// seconds. A guard that wants its own ceiling still passes one, which the second half checks.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, origin }) => {
  await p.route('**/slow-page.html', async (route) => {
    await new Promise((r) => setTimeout(r, 12000));
    await route.fulfill({ status: 200, contentType: 'text/html', body: '<!doctype html><title>slow</title><p id="ok">slow page</p>' });
  });
  const t0 = Date.now();
  await p.goto(origin + '/slow-page.html', { waitUntil: 'domcontentloaded' });
  const took = Date.now() - t0;
  assert.ok(took > 9000, 'the page really was slower than the old eight seconds (' + took + ' ms)');
  assert.equal(await p.evaluate(() => (document.getElementById('ok') || {}).textContent), 'slow page', 'and the page that arrived is the one asked for');

  // and a guard that sets its own ceiling still gets it, not the harness's
  let refused = '';
  try {
    await p.goto(origin + '/slow-page.html', { waitUntil: 'domcontentloaded', timeout: 1500 });
  } catch (e) { refused = String(e && e.message || e).slice(0, 80); }
  assert.match(refused, /Timeout 1500ms exceeded/, 'a guard that asks for 1500 ms still gets 1500 ms (' + refused + ')');

  console.log('PASS a second page waited ' + took + ' ms for a page the harness held for 12 s, and a guard that asks for less still gets less');
});
