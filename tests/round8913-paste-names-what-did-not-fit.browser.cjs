// Round 8913 (w6): pasting more links than the queue can take said "50 videos added to queue" and nothing else. Measured on
// main: 55 links into an empty queue left 50 rows, a toast reading "50 videos added to queue", and no line anywhere naming
// the 5 - the count of what did not fit went to showLibErr, a line this path never makes visible. The toast now carries the
// queue's own words for the cap.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, openSource }) => {
  await openSource();
  const add = async (n, base) => {
    const links = [];
    for (let i = 0; i < n; i++) links.push('https://www.youtube.com/watch?v=' + String(base + i).slice(0, 11));
    await p.evaluate((text) => { const el = document.getElementById('linkInput'); el.value = text; el.dispatchEvent(new Event('input', { bubbles: true })); document.getElementById('queueBtn').click(); }, links.join(' '));
    /* Stale pin (downloader): this read slept five seconds and then looked at #vpToast. Measured on the tip: the note is
       there at 50 ms, 200 ms and 500 ms after the press ("2 videos added to queue", class "show vp-drain") and gone by
       1000 ms, so a five-second read finds an empty toast and calls a working confirmation missing. The note is caught as
       it appears now, and the rows are read after it. */
    const caught = await (async () => {
      for (let i = 0; i < 40; i++) {
        const t = await p.evaluate(() => (document.getElementById('vpToast') || {}).textContent || '');
        if (t.trim()) return t;
        await p.waitForTimeout(50);
      }
      return '';
    })();
    return p.evaluate((toast) => ({ rows: document.querySelectorAll('#queueList > *').length, toast }), caught);
  };
  const small = await add(3, 50000000000);
  assert.equal(small.rows, 3, 'three links make three rows: ' + JSON.stringify(small));
  assert.equal(small.toast, '3 videos added to queue', 'and a paste that all fits says only what it added: ' + small.toast);

  // three are already in the queue, so 47 of the 55 fit and 8 are left out
  const big = await add(55, 60000000000);
  assert.equal(big.rows, 50, 'the queue stops at fifty: ' + JSON.stringify(big));
  assert.equal(big.toast, '47 videos added to queue - 8 left out - the queue holds 50 videos.', 'and the toast names the eight that did not fit: ' + big.toast);
  console.log('Round 8913: a paste that overflows the queue names what did not fit, in the queue\'s own words');
});
