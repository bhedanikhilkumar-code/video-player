// Run: node tests/round7451-clear-watched-keeps-pins.browser.cjs
// Round 7451: Clear watched in Watch later removed every watched row, pinned ones included, while
// the Trim old chip right beside it keeps pinned rows and says so. One tap dropped a row the user
// had pinned on purpose; the kept pins are now left alone and named in the toast.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await p.evaluate(() => {
    localStorage.setItem('vp-library.v1', JSON.stringify({
      queue: [],
      favs: [],
      later: [
        { id: 'aaa00000001', title: 'watched free', ts: Date.now(), done: true },
        { id: 'aaa00000002', title: 'watched pinned', ts: Date.now(), pin: true },
        { id: 'aaa00000003', title: 'unwatched', ts: Date.now() }
      ],
      hist: [{ id: 'aaa00000001', title: 'watched free', done: true }, { id: 'aaa00000002', title: 'watched pinned', done: true }]
    }));
  });
  await boot();
  await p.waitForFunction(() => window.__vpMainOk325);
  const out = await p.evaluate(async () => {
    const btn = document.getElementById('laterClrWBtn');
    if (!btn) return { err: 'the Clear watched chip was not found' };
    btn.click();
    const seen = [];
    for (let i = 0; i < 20; i++) {
      const t = (document.getElementById('vpToast') || {}).textContent || '';
      if (t && seen.indexOf(t) < 0) seen.push(t);
      await new Promise(function (r) { setTimeout(r, 50); });
    }
    const lib = JSON.parse(localStorage.getItem('vp-library.v1') || '{}');
    return { seen: seen, later: (lib.later || []).map(function (x) { return x.id; }) };
  });
  assert.ok(!out.err, out.err);
  assert.deepEqual(out.later.sort(), ['aaa00000002', 'aaa00000003'], 'the pinned watched row must stay: ' + JSON.stringify(out.later));
  assert.ok(out.seen.some(function (t) { return /1 watched video removed/.test(t); }), 'the count names what went: ' + JSON.stringify(out.seen));
  assert.ok(out.seen.some(function (t) { return /(pinned videos were kept|pinned video was kept)/.test(t); }), 'the kept pin is named: ' + JSON.stringify(out.seen));
  assert.deepEqual(errors, []);
  console.log('PASS Clear watched keeps a pinned row and says it was kept');
}).catch(e => { console.error(e); process.exitCode = 1; });
