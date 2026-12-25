// Restoring a restore point replaces the queue but kept the "next play" spot (qAfter) from the old one, so Next
// answered "Queue finished" over a restored queue that had a video waiting.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await p.evaluate(() => {
    localStorage.setItem('vp-library.v1', JSON.stringify({
      qcur: null, hist: [], favs: [], later: [],
      queue: [
        { id: 'qra00000001', title: 'Alpha' },
        { id: 'qra00000002', title: 'Bravo' },
        { id: 'qra00000003', title: 'Charlie' }
      ]
    }));
    localStorage.setItem('vp-restorepoints.v1', JSON.stringify([{
      ts: Date.now() - 3600000, kind: 'manual', name: 'TestPoint7405',
      d: { queue: [{ id: 'qrd00000001', title: 'Restored one' }, { id: 'qrd00000002', title: 'Restored two' }], favs: [], later: [], playlists: [] }
    }]));
  });
  await boot();
  // Play the last queue row, then remove it: qPos = -1 and qAfter remembers a spot past the end.
  await p.locator('#queueList li').nth(2).locator('button.lib-open').click();
  await p.waitForFunction(() => document.querySelector('#frameBox iframe') && /embed\/qra00000003/.test(document.querySelector('#frameBox iframe').src), null, { timeout: 12000 });
  await p.locator('#queueList li').nth(2).getByRole('button', { name: /Remove/ }).first().click();
  await p.waitForTimeout(400);
  // Restore the point: the queue is replaced with two videos.
  await p.evaluate(() => { window.vpConfirm = () => Promise.resolve(true); });
  const rest = await p.evaluate(() => {
    const rows = [...document.querySelectorAll('#rpRows > div')];
    const row = rows.find(r => r.textContent.indexOf('TestPoint7405') >= 0);
    if (!row) return { why: 'no row for the seeded point: ' + rows.map(r => r.textContent.slice(0, 40)).join(' | ') };
    const b = [...row.querySelectorAll('button')].find(x => x.textContent.trim() === 'Restore');
    if (!b) return { why: 'no Restore chip' };
    b.click();
    return { ok: true };
  });
  assert.ok(!rest.why, rest.why);
  await p.waitForTimeout(600);
  const queue = await p.evaluate(() => JSON.parse(localStorage.getItem('vp-library.v1') || '{}').queue || []);
  assert.equal(queue.length, 2, 'the point was restored: ' + JSON.stringify(queue));
  // Next must play the restored queue's first video, not call the queue finished.
  await p.click('#nextBtn');
  await p.waitForTimeout(900);
  const out = await p.evaluate(() => ({
    src: (document.querySelector('#frameBox iframe') || {}).src || '',
    toast: (document.getElementById('vpToast') || {}).textContent || ''
  }));
  assert.match(out.src, /embed\/qrd00000001/, 'Next plays the restored queue: ' + out.src + ' | toast: ' + out.toast);
  assert.deepEqual(errors, []);
  console.log('PASS Restoring a restore point resets the next-play spot');
}).catch(e => { console.error(e); process.exitCode = 1; });
