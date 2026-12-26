// Run: node tests/round7452-favs-clear-watched-keeps-pins.browser.cjs
// Round 7452: the same hole round 7451 closed in Watch later was still open in Favourites - Clear
// watched dropped a pinned favourite, a row the user asked to keep. Pinned rows now stay and the
// toast names how many were kept.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await p.evaluate(() => {
    localStorage.setItem('vp-library.v1', JSON.stringify({
      queue: [], later: [],
      favs: [
        { id: 'aaa00000001', title: 'watched free', done: true },
        { id: 'aaa00000002', title: 'watched pinned', pin: true },
        { id: 'aaa00000003', title: 'unwatched' }
      ],
      hist: [{ id: 'aaa00000001', title: 'watched free', done: true }, { id: 'aaa00000002', title: 'watched pinned', done: true }]
    }));
  });
  await boot();
  await p.waitForFunction(() => window.__vpMainOk325);
  const out = await p.evaluate(async () => {
    const btn = document.getElementById('favClrWBtn');
    if (!btn) return { err: 'the Clear watched favourites chip was not found' };
    btn.click();
    const seen = [];
    for (let i = 0; i < 20; i++) {
      const t = (document.getElementById('vpToast') || {}).textContent || '';
      if (t && seen.indexOf(t) < 0) seen.push(t);
      await new Promise(function (r) { setTimeout(r, 50); });
    }
    const lib = JSON.parse(localStorage.getItem('vp-library.v1') || '{}');
    return { seen: seen, favs: (lib.favs || []).map(function (x) { return x.id; }) };
  });
  assert.ok(!out.err, out.err);
  assert.deepEqual(out.favs.sort(), ['aaa00000002', 'aaa00000003'], 'the pinned favourite must stay: ' + JSON.stringify(out.favs));
  assert.ok(out.seen.some(function (t) { return /1 watched video removed/.test(t); }), 'the count names what went: ' + JSON.stringify(out.seen));
  assert.ok(out.seen.some(function (t) { return /(pinned videos were kept|pinned video was kept)/.test(t); }), 'the kept pin is named: ' + JSON.stringify(out.seen));
  assert.deepEqual(errors, []);
  console.log('PASS Clear watched in Favourites keeps a pinned row and says it was kept');
}).catch(e => { console.error(e); process.exitCode = 1; });
