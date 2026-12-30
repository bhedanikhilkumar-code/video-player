// GUARD-BUDGET: 90 s - one boot with the clock pinned, one jump past midnight, and up to 40 s waiting for the repaint; measured 45 s on this box 2026-12-27
// Round 14847 (lane w17): a row's "Added today" follows the clock past midnight.
//
// Measured on main with the clock pinned: a Watch later row added at 23:58 reads "Added today" at 23:59, and still reads
// "Added today" after the clock moves to 00:02 - the age line is computed when the row is painted and nothing repaints at
// the day boundary. A tab left open overnight tells the person a video was saved today when it was saved yesterday.
const assert = require('node:assert/strict');
require('./local-fixture.cjs')();
require('./round538-harness.cjs')(async ({ p, boot }) => {
  const now = new Date();
  const start = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 23, 59, 0).getTime();
  await p.addInitScript(({ start }) => {
    const RealDate = Date;
    let fake = start;
    window.__vpSetClock = (ms) => { fake = ms; };
    function FakeDate(...a) { if (a.length === 0) return new RealDate(fake); return new RealDate(...a); }
    FakeDate.prototype = RealDate.prototype;
    FakeDate.now = () => fake;
    FakeDate.parse = RealDate.parse;
    FakeDate.UTC = RealDate.UTC;
    window.Date = FakeDate;
  }, { start });
  await p.evaluate((start) => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], later: [{ id: 'w17l0000001', title: 'Later one', added: start - 60000, ts: start - 60000, t: start - 60000 }], favs: [], hist: [] }));
  }, start);
  await boot();
  await p.waitForFunction(() => window.__vpMainOk325 === true, null, { timeout: 60000 });
  await p.waitForTimeout(1200);
  await p.evaluate(() => { const b = Array.from(document.querySelectorAll('button,a,[role=tab]')).find(x => /^Library$/i.test((x.textContent || '').trim())); if (b) b.click(); });
  await p.waitForTimeout(900);
  const rowText = () => p.evaluate(() => {
    const body = document.getElementById('library-body');
    const row = body ? body.querySelector('li[data-vid="w17l0000001"]') : null;
    return row ? (row.textContent || '').replace(/\s+/g, ' ').trim() : 'no row';
  });
  const at2359 = await rowText();
  console.log('at 23:59: ' + JSON.stringify(at2359.slice(0, 90)));
  assert.ok(/Added today/.test(at2359), 'the row did not start on "Added today": ' + JSON.stringify(at2359));

  await p.evaluate((ms) => { window.__vpSetClock(ms); }, start + 3 * 60 * 1000);
  let moved = '';
  for (let i = 0; i < 20; i++) {
    await p.waitForTimeout(2000);
    moved = await rowText();
    if (/Added yesterday/.test(moved)) break;
  }
  console.log('after the clock passed midnight: ' + JSON.stringify(moved.slice(0, 90)));
  assert.ok(/Added yesterday/.test(moved), 'the row still claims it was added today after midnight: ' + JSON.stringify(moved));
  console.log('PASS: the age line follows the clock past midnight without a reload.');
});
