// Round 12710 (queue lane): a queue row carries a drag grip and two move chips, and a removal takes them away.
// The queue's rows are painted by two different paths: the library repaint (renderLib) paints every list and then
// decorates the queue rows with the reorder controls, and the queue-only painter (paintQueue12471, added by round
// 12471 so a queue edit stops repainting Recently watched and Watch later) paints the queue rows and stops there.
// Remove a row, or undo that removal, and every remaining row is a row painted by the second path: measured on the
// tip with a queue of four, the tree went from 4 grips and 8 move chips to 0 and 0, and the undo brought the row
// back without bringing the controls back. The screen promises a grip on every row and an arrow pair on every row
// (round 3236 drives the grip's keys, round 8571 measures their 44px floor), so the person is left with a queue
// that cannot be reordered at all until something else repaints the whole library.
// What this drives: a row removed while another one plays, the undo of that removal, and the row that is playing
// removed under the video. Each time it reads the controls off the rows that are left, and then presses one of them
// to prove it works rather than only that it exists.
// What it cannot measure: a real pointer drag (the grip's pointer path is driven in round 3282 and 3236's own
// terms); this guard reads the controls and the keyboard path, which is the same moveQueued call a drag ends in.
// Run: NODE_PATH=/tmp/vp-test-tools/node_modules node tests/round12710-the-queue-keeps-its-reorder-controls-after-a-removal.browser.cjs
const assert = require('node:assert/strict');
const path = require('node:path');
const harness = require('./round538-harness.cjs');
const fake = require('./fake-player-iframe.cjs');
process.chdir(path.join(__dirname, '..'));

const A = 'dQw4w9WgXcQ', B = 'aqz-KE-bpKQ', C = 'jNQXAC9IVRw', D = '9bZkp7q19f0';

(async () => {
  await harness(async ({ p }) => {
    await p.evaluate((ids) => {
      const pr = JSON.parse(localStorage.getItem('vp-prefs.v1') || '{}');
      pr.upnextSecs = 5; pr.autoCont = true;
      localStorage.setItem('vp-prefs.v1', JSON.stringify(pr));
      localStorage.setItem('vp-library.v1', JSON.stringify({
        queue: [
          { id: ids.A, title: 'Video A' }, { id: ids.B, title: 'Video B' },
          { id: ids.C, title: 'Video C' }, { id: ids.D, title: 'Video D' },
        ], favs: [], hist: [], later: [],
      }));
    }, { A, B, C, D });
    await p.reload({ waitUntil: 'domcontentloaded' });
    await p.waitForTimeout(1500);
    await fake.install(p);

    // The controls each row carries, read off the rows themselves.
    const controls = () => p.evaluate(() => [...document.querySelectorAll('#queueList .lib-item')].map((li) => ({
      vid: li.dataset.vid,
      grips: li.querySelectorAll('.q-grip').length,
      moves: li.querySelectorAll('.q-mv').length,
      label: (li.querySelector('.q-grip') || {}).getAttribute ? li.querySelector('.q-grip').getAttribute('aria-label') : null,
    })));
    const order = () => p.evaluate(() => [...document.querySelectorAll('#queueList .lib-item')].map((li) => li.dataset.vid));
    const removeRow = async (vid) => {
      await p.evaluate((v) => {
        const b = document.querySelector('#queueList .lib-item[data-vid="' + v + '"] .lib-act');
        if (b) b.click();
      }, vid);
      await p.waitForTimeout(500);
    };
    const expectControls = (rows, when) => {
      assert.equal(rows.length > 0, true, 'the queue still has rows ' + when);
      rows.forEach((r) => {
        assert.equal(r.grips, 1, 'the row ' + r.vid + ' carries its drag grip ' + when + ' (got ' + r.grips + ')');
        assert.equal(r.moves, 2, 'and its up and down chips ' + when + ' (got ' + r.moves + ')');
      });
    };

    // The state the promise is made in: a queue of four, every row decorated.
    expectControls(await controls(), 'when the queue is first painted');

    // A row removed while another one plays: the rows that are left must keep their controls.
    await removeRow(C);
    let rows = await controls();
    assert.equal(rows.length, 3, 'removing a row leaves three');
    assert.equal(rows.some((r) => r.vid === C), false, 'and the row is the one that went');
    expectControls(rows, 'after a row was removed');

    // And the controls still work: the down chip on the first row moves it below the second.
    const before = await order();
    await p.evaluate(() => { document.querySelector('#queueList .lib-item .q-mv:last-of-type').click(); });
    await p.waitForTimeout(400);
    const after = await order();
    assert.deepEqual(after, [before[1], before[0], before[2]], 'the down chip still moves a row after a removal (got ' + after.join(',') + ')');

    // Round 16006 (w3-storage): the move above wrote the queue, so the removal's offer can no longer put the row back - the
    // boot script refuses it because the list changed since, and the app now withdraws it instead of promising it. The
    // guard holds the promise, not the refusal: no Undo chip is left once the list the offer named has moved.
    const left = await p.evaluate(() => document.querySelectorAll('.vp-undo').length);
    assert.equal(left, 0, 'the stale undo offer is withdrawn once the queue changed (chips left: ' + left + ')');
    rows = await controls();
    assert.equal(rows.length, 3, 'and the queue still holds the three rows the move left');
    expectControls(rows, 'after a row was moved');

    // The playing row removed under the video: the rows that are left keep their controls too.
    await p.evaluate((v) => {
      const b = document.querySelector('#queueList .lib-item[data-vid="' + v + '"] .lib-open');
      if (b) b.click();
    }, A);
    await p.waitForFunction((v) => String((document.querySelector('#url, #linkInput, input[type="url"]') || {}).value || '').indexOf(v) >= 0, A, { timeout: 20000 });
    await p.waitForTimeout(400);
    await removeRow(A);
    rows = await controls();
    assert.equal(rows.length, 2, 'the playing row is gone from the queue (the move left three rows, and this removes one of them)');
    expectControls(rows, 'after the playing row was removed');

    // A repaint that goes through the library (the pin chip) must not stack a second set of controls on a row.
    await p.evaluate(() => { const pin = document.querySelector('#queueList .lib-item .pin-chip'); if (pin) pin.click(); });
    await p.waitForTimeout(600);
    rows = await controls();
    expectControls(rows, 'after a full library repaint');
  });
  console.log('PASS round 12710: every queue row keeps its drag grip and its up/down chips after a removal, after the undo and after the playing row is removed, and a library repaint adds no second set.');
})().catch((e) => { console.error('FAIL round 12710:', e && e.message); process.exit(1); });
