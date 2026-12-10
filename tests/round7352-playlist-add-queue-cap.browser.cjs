// "Add queue" fills a playlist up to its 50-video cap but the message counted only what went in, so the
// videos left out were never named.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await p.evaluate(() => {
    const items = [];
    for (let i = 1; i <= 45; i++) items.push({ id: 'plitem' + String(i).padStart(5, '0'), title: 'in list ' + i });
    localStorage.setItem('vp-playlists.v1', JSON.stringify([{ name: 'Course', items }]));
    const queue = [];
    for (let i = 1; i <= 10; i++) queue.push({ id: 'qitem' + String(i).padStart(6, '0'), title: 'queued ' + i, dur: 600 });
    localStorage.setItem('vp-library.v1', JSON.stringify({ queue, favs: [], later: [], hist: [] }));
  });
  await boot();
  await p.waitForFunction(() => window.__vpMainOk325);
  const out = await p.evaluate(() => new Promise(resolve => {
    const b = Array.from(document.querySelectorAll('button')).find(x => (x.textContent || '').trim() === 'Add queue');
    if (!b) return resolve({ msg: 'button not found', n: -1 });
    b.click();
    setTimeout(() => {
      let n = -1; try { n = JSON.parse(localStorage.getItem('vp-playlists.v1') || '[]')[0].items.length; } catch (e) {}
      resolve({ msg: (document.getElementById('plMsg') || {}).textContent || '', n });
    }, 600);
  }));
  assert.equal(out.n, 50, 'the playlist stops at fifty videos: ' + out.n + ' / ' + String(out.msg).slice(0, 80));
  assert.match(out.msg, /5 left out/, 'the videos that did not fit are named: ' + out.msg.slice(0, 160));
  assert.deepEqual(errors, []);
  console.log('PASS adding the queue to a nearly full playlist names the videos left out');
}).catch(e => { console.error(e); process.exitCode = 1; });
