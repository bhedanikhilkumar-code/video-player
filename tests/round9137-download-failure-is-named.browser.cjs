// Round 9137: a download that cannot reach the server says so, and offers the next step.
// GUARD-BUDGET: 120 s - measured 117.3 s alone on 2026-12-30 by scripts/guard-budget.py
//
// Worker 7's area, measured rather than read. The harness blocks every request that leaves the page, so a queued link
// to an unreachable host fails the way an unreachable server fails. The assertions are about state, not sentences: a
// failure is what makes the Retry chip appear and changes the status line, and a finished download is what offers a
// Save link. Neither is compared to a copy of the app's words.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await boot();
  await p.evaluate(() => {
    document.getElementById('dlUrl').value = 'https://example.invalid/clip.mp4';
    document.getElementById('dlQAllBtn').click();
  });
  /* Round 13968/16363: the press opens the link before it queues the row, so the row appears once that lookup has failed
     rather than within 400 ms. The claim is unchanged, so the guard waits for the row. */
  await p.waitForFunction(() => document.querySelectorAll('#dlQ li').length === 1, null, { timeout: 40000, polling: 250 });
  const queued = await p.evaluate(() => ({
    rows: document.querySelectorAll('#dlQ li').length,
    status: (document.getElementById('dlStatus') || {}).textContent.trim(),
    start: !!document.getElementById('dlQStart') && !document.getElementById('dlQStart').hidden
  }));
  assert.equal(queued.rows, 1, 'the link was queued as one row (' + JSON.stringify(queued) + ')');
  assert.ok(queued.status.length > 0, 'and the status line says the queue has work (' + JSON.stringify(queued) + ')');

  await p.evaluate(() => { const b = document.getElementById('dlQStart'); if (b) b.click(); });
  const startedStatus = await p.evaluate(() => (document.getElementById('dlStatus') || {}).textContent.trim());

  // The failure shows itself: the Retry chip appears, the status line changes, and no Save link is offered.
  await p.waitForFunction(() => { const r = document.getElementById('dlQRetry'); return r && !r.hidden; }, null, { timeout: 90000, polling: 500 });
  const failed = await p.evaluate(() => {
    const row = document.querySelector('#dlQ li');
    return {
      status: (document.getElementById('dlStatus') || {}).textContent.trim(),
      row: row ? row.textContent.replace(/\s+/g, ' ').trim() : '',
      saveLinks: row ? row.querySelectorAll('a[download], a[href^="http"], a[href^="blob:"]').length : 0,
      retry: !document.getElementById('dlQRetry').hidden
    };
  });
  assert.notEqual(failed.status, startedStatus, 'the status line moves off "downloading" when the download fails (' + JSON.stringify({ startedStatus, failed }) + ')');
  assert.ok(failed.retry, 'and the queue offers a retry (' + JSON.stringify(failed) + ')');
  assert.equal(failed.saveLinks, 0, 'nothing in the row offers the file as if it had arrived (' + JSON.stringify(failed) + ')');

  assert.deepEqual(errors, []);
  console.log('PASS a download that cannot reach the server is named: ' + JSON.stringify({ startedStatus, failed: failed.status, row: failed.row.slice(0, 60) }));
}).catch((e) => { console.error(e); process.exitCode = 1; });
