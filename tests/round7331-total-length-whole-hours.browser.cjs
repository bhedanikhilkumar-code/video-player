// The queue, Watch later and favourites "Total length" lines each carry their own copy of the
// watch-time formatter, and it printed the minutes part unconditionally: two hour-long videos
// read "~ 2 hr 0 min" instead of "~ 2 hr". Round 7331 drops the empty minutes part and keeps
// the real minutes when there are any.
const assert = require('node:assert/strict');
const seed = (durs) => {
  const lib = { queue: [], favs: [], later: [], hist: [] };
  durs.forEach((d, i) => {
    const id = 'qh' + String(i + 1).padStart(9, '0');
    lib.queue.push({ id, t: 0 });
    lib.favs.push({ id, t: 0 });
    lib.later.push({ id, t: 0 });
    lib.hist.push({ id, dur: d, t: 0, at: Date.now() - 60000 * (i + 1) });
  });
  return lib;
};
const read = () => p.evaluate(() => ({
  queue: (document.getElementById('queueTime') || {}).textContent || '',
  later: (document.getElementById('laterTime') || {}).textContent || '',
  favs: (document.getElementById('favTime') || {}).textContent || ''
}));
let p;
require('./round538-harness.cjs')(async (ctx) => {
  p = ctx.p;
  const boot = ctx.boot;
  // Two hour-long videos: a whole number of hours, so no minutes part belongs in the line.
  await p.evaluate(lib => { localStorage.setItem('vp-library.v1', JSON.stringify(lib)); }, seed([3600, 3600]));
  await boot();
  await p.waitForFunction(() => window.__vpMainOk325);
  await p.waitForFunction(() => {
    const q = (document.getElementById('queueTime') || {}).textContent || '';
    const l = (document.getElementById('laterTime') || {}).textContent || '';
    const f = (document.getElementById('favTime') || {}).textContent || '';
    return /hr/.test(q) && /hr/.test(l) && /hr/.test(f);
  });
  let t = await read();
  for (const [name, txt] of Object.entries(t)) {
    assert.ok(/2 hr/.test(txt), name + ' total reads two hours: ' + txt);
    assert.ok(!/0 min/.test(txt), name + ' total drops the empty minutes part: ' + txt);
  }
  // A half hour on top of the two hours still prints its minutes.
  await p.evaluate(lib => { localStorage.setItem('vp-library.v1', JSON.stringify(lib)); }, seed([3600, 3600, 1800]));
  await boot();
  await p.waitForFunction(() => window.__vpMainOk325);
  await p.waitForFunction(() => /2 hr 30 min/.test((document.getElementById('queueTime') || {}).textContent || ''));
  t = await read();
  for (const [name, txt] of Object.entries(t)) {
    assert.ok(/2 hr 30 min/.test(txt), name + ' total keeps the real minutes: ' + txt);
  }
  assert.deepEqual(ctx.errors, []);
  console.log('PASS the total-length lines say "2 hr" for whole hours and keep the minutes otherwise');
}).catch(e => { console.error(e); process.exitCode = 1; });
