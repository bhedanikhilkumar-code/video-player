// Round 13683 (w15): a row that has been replaced is collectable.
// Measured with heap snapshots on the base tree (a snapshot collects first, so its counts are live): after 3 repaints of a
// 200-row history list 477 row buttons were alive for 200 rows in the document, after 12 repaints 837 - and the retainer path
// of a detached row was button <- li.lib-item <- ul.lib-list <- Array <- closure scope vpSplitCapList <- window. The cap cache
// held the list element in an array that was never pruned, so every list element ever measured stayed alive with its rows.
// The guard counts button objects rather than DOM nodes, because the leak is exactly the objects the DOM no longer holds.
const assert = require('node:assert/strict');
const harness = require('./round538-harness.cjs');
const mkRows = (n, pre) => Array.from({ length: n }, (_, i) => ({ id: (pre + i.toString(36) + 'abcdefghijklmnop').slice(0, 11), title: 'Video ' + i + ' about a fairly ordinary subject', ts: Date.now() - i * 3600000, t: 20, dur: 600 }));
const REPAINTS = Number(process.env.W15_REPAINTS || 10);
// Today a repaint costs about 200 button objects that stay alive (measured: +1,731 over ten repaints on the base tree at
// e83d4af6, +1,845 over nine on an earlier tip). With the fix the growth over the same run is between -252 and +45, and one
// landing run on a busy box read +334. A margin of 900 sits at 2.7x the noisiest fixed reading and the leak still fails it by
// nearly double, so the guard cannot pass on the behaviour it is there to catch.
const MARGIN = Number(process.env.W15_MARGIN || 900);
harness(async ({ p, c, boot }) => {
  await p.evaluate((data) => { localStorage.clear(); localStorage.setItem('vp-tour.v1','1'); localStorage.setItem('vp-prefs.v1', JSON.stringify({lang:'en', histCap395: 200})); localStorage.setItem('vp-library.v1', JSON.stringify(data)); }, { hist: mkRows(200,'h'), favs: mkRows(60,'f'), later: mkRows(40,'l'), queue: mkRows(10,'q') });
  const cdp = await c.newCDPSession(p);
  await cdp.send('Runtime.enable').catch(() => {});
  await boot();
  const buttons = async () => {
    await cdp.send('HeapProfiler.collectGarbage').catch(() => {});
    const proto = await cdp.send('Runtime.evaluate', { expression: 'HTMLButtonElement.prototype' });
    const objs = await cdp.send('Runtime.queryObjects', { prototypeObjectId: proto.result.objectId });
    const len = await cdp.send('Runtime.callFunctionOn', { objectId: objs.objects.objectId, functionDeclaration: 'function(){ return this.length; }', returnByValue: true });
    // The array queryObjects hands back holds every button it returned, so it is released before the next count - otherwise
    // the instrument keeps the objects it is counting and the second count reads its own first reading.
    await cdp.send('Runtime.releaseObject', { objectId: objs.objects.objectId }).catch(() => {});
    await cdp.send('Runtime.releaseObject', { objectId: proto.result.objectId }).catch(() => {});
    const dom = await p.evaluate(() => document.querySelectorAll('button').length);
    return { live: len.result.value, dom };
  };
  const play = async () => { await p.evaluate(() => { const r = document.querySelector('#histList li.lib-item .lib-open'); if (r) r.click(); }); await new Promise((r) => setTimeout(r, 1200)); };
  for (let i = 0; i < 2; i++) await play();
  const a = await buttons();
  for (let i = 0; i < REPAINTS; i++) await play();
  const b = await buttons();
  const growth = b.live - a.live;
  console.log('after 2 repaints: ' + a.live + ' button objects live (' + a.dom + ' in the document); after ' + (REPAINTS + 2) + ': ' + b.live + ' live (' + b.dom + ' in the document); growth ' + growth + ' over ' + REPAINTS + ' repaints, margin ' + MARGIN);
  assert.ok(b.dom === a.dom, 'the document holds the same buttons before and after, so this measures what the page no longer shows: ' + a.dom + ' then ' + b.dom);
  assert.ok(growth <= MARGIN, 'a replaced row is collectable: ' + growth + ' button objects stayed alive over ' + REPAINTS + ' repaints of a 200-row list, and the margin is ' + MARGIN + ' (a leaking tree grows about 205 per repaint)');
  console.log('PASS round13683: a replaced row is collectable - ' + growth + ' button objects retained over ' + REPAINTS + ' repaints, against 1,731 measured on the base tree');
}).catch((e) => { console.error('FAIL ' + e.message); process.exit(1); });
