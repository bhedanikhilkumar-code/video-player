// Parking a playlist in Watch later stops at the 50-video cap but the message only counted what went
// in, so the videos left out were never named (the rule every other add path follows).
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await p.evaluate(() => {
    const items = [];
    for (let i = 1; i <= 6; i++) items.push({ id: 'pitem' + String(i).padStart(6, '0'), title: 'lesson ' + i });
    localStorage.setItem('vp-playlists.v1', JSON.stringify([{ name: 'Course', items }]));
    const later = [];
    for (let i = 1; i <= 48; i++) later.push({ id: 'later' + String(i).padStart(6, '0'), title: 'parked ' + i, ts: 1700000000000 });
    localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], favs: [], later, hist: [] }));
  });
  await boot();
  await p.waitForFunction(() => window.__vpMainOk325);
  const out = await p.evaluate(() => new Promise(resolve => {
    const all = Array.from(document.querySelectorAll('button'));
    const b = all.find(x => (x.textContent || '').trim() === 'To Watch later');
    if (!b) return resolve({ msg: 'button not found', n: -1, text: all.map(x => (x.textContent || '').trim()).filter(Boolean).slice(0, 40).join('|') });
    b.click();
    setTimeout(() => {
      let n = -1; try { n = JSON.parse(localStorage.getItem('vp-library.v1') || '{}').later.length; } catch (e) {}
      resolve({ msg: (document.getElementById('plMsg') || {}).textContent || '', n });
    }, 600);
  }));
  assert.ok(out.n === 50, 'Watch later stops at fifty: ' + out.n + ' / ' + String(out.msg).slice(0, 80));
  assert.match(out.msg, /4 left out/, 'the videos that did not fit are named: ' + out.msg.slice(0, 160));
  assert.deepEqual(errors, []);
  console.log('PASS parking a playlist in Watch later names the videos that did not fit');
}).catch(e => { console.error(e); process.exitCode = 1; });
