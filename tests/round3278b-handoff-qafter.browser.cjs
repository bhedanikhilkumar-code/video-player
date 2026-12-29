// Round 3278b: the handoff link's ?q= block carried the queue from row 0 whenever
// the Remove chip had removed the playing row (qAfter set, qPos = -1), so the other
// device was offered videos you already watched, while its own description says it
// offers "your upcoming queue". The window now starts at the remembered row.
require('./round445-harness.cjs')(async ({ p, c, boot }) => {
  await c.addInitScript(() => {
    if (location.hostname !== 'localhost') return;
    try {
      // vpCopySafe prefers navigator.clipboard.writeText (works in headless); record it
      navigator.clipboard.writeText = function (t) { window.__copied = String(t); return Promise.resolve(); };
      Document.prototype.execCommand = function () {
        var ta = document.querySelector('textarea[readonly]');
        if (ta) window.__copied = ta.value;
        return true;
      };
      localStorage.setItem('vp-library.v1', JSON.stringify({
        hist: [], favs: [], later: [], qcur: null,
        queue: [
          { id: 'dQw4w9WgXcQ', title: 'Alpha' },
          { id: 'oHg5SJYRHA0', title: 'Bravo' },
          { id: 'kJQP7kiw5Fk', title: 'Charlie' },
          { id: 'LXb3EKWsInQ', title: 'Delta' },
          { id: 'M7lc1UVf-VE', title: 'Echo' }
        ]
      }));
    } catch (e) {}
  });
  await boot();
  // play Bravo, remove its row: qAfter remembers Charlie at index 1
  await p.locator('#queueList li').nth(1).locator('button.lib-open').click();
  await p.waitForFunction(() => document.querySelector('#frameBox iframe') && /embed\/oHg5SJYRHA0/.test(document.querySelector('#frameBox iframe').src), null, { timeout: 10000 });
  await p.locator('#queueList li').nth(1).getByRole('button', { name: /Remove/ }).first().click();
  await p.waitForTimeout(400);
  await p.evaluate(() => document.getElementById('handoffBtn').click());
  await p.waitForFunction(() => window.__copied && window.__copied.indexOf('&q=') >= 0, null, { timeout: 5000 });
  const ids = await p.evaluate(() => {
    var m = /[?&]q=([^&]+)/.exec(window.__copied);
    var b64 = m[1].replace(/-/g, '+').replace(/_/g, '/');
    var json = JSON.parse(decodeURIComponent(escape(atob(b64))));
    return json.v.map(function (x) { return x[0]; });
  });
  // the other device must be offered the upcoming rows, not the already-played Alpha
  require('node:assert/strict').deepEqual(ids, ['kJQP7kiw5Fk', 'LXb3EKWsInQ', 'M7lc1UVf-VE']);
  console.log('round3278b handoff qAfter window OK');
});
