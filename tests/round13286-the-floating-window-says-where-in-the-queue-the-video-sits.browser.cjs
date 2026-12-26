// GUARD-BUDGET: 100 s - measured against a 5 s default; it opens the floating window twice and waits on its own badge by
// state rather than on a clock.
// Run: node tests/round13286-the-floating-window-says-where-in-the-queue-the-video-sits.browser.cjs
// Round 13286 (lane 13): round 13200 put the local queue's position in the lock screen's album and round 13243 did the same
// for a link, and both left the floating window - the surface where the person can least see the queue - saying nothing
// about where the video sits in it. The window's own title line carries the same "2 of 3", painted from the same qPos and
// lib.queue the album is painted from, and the window's own Next moves it.
//
// The guard opens the window with a real click on the app's float chip, because Document Picture-in-Picture needs a user
// gesture and an element.click() is not one. It asserts the window is open before it reads the badge, so it cannot pass by
// the surface being absent. The single-video case runs first, on a queue of one, because the queue is stored: pasting the
// other two first would leave the page with three and no way back to one without a second context.
const assert = require('node:assert/strict');
const fake = require('./fake-player-iframe.cjs');

require('./round538-harness.cjs')(async ({ p, boot }) => {
  await fake.install(p);
  await boot();

  const playing = () => p.evaluate(() => ((document.querySelector('#frameBox iframe') || {}).src || '').match(/embed\/([A-Za-z0-9_-]+)/)?.[1] || null);
  const badge = () => p.evaluate(() => {
    const w = documentPictureInPicture.window;
    if (!w) return null;
    const q = w.document.querySelector('.q');
    return q ? { text: (q.textContent || '').trim(), hidden: !!q.hidden } : null;
  });
  const openWindow = async (where) => {
    await p.bringToFront();
    await p.locator('#pipFloatBtn286').click({ force: true });
    try {
      await p.waitForFunction(() => { try { return !!documentPictureInPicture.window; } catch (e) { return false; } }, null, { timeout: 20000 });
    } catch (e) {
      const seen = await p.evaluate(() => { try { return documentPictureInPicture.window ? 'open' : 'none'; } catch (err) { return 'err: ' + err.message; } });
      assert.fail('premise: the float chip opens a window (' + where + '), saw ' + seen);
    }
    const chip = await p.evaluate(() => { const b = document.getElementById('pipFloatBtn286'); return b ? b.className : null; });
    assert.ok(/active/.test(chip || ''), 'premise: the float chip says the window is open (' + where + '), saw ' + JSON.stringify(chip));
  };
  const closeWindow = () => p.evaluate(() => { try { documentPictureInPicture.window.close(); } catch (e) {} });
  const waitBadge = async (want, what) => {
    try {
      await p.waitForFunction((w) => {
        const win = documentPictureInPicture.window;
        const q = win && win.document.querySelector('.q');
        return !!q && !q.hidden && (q.textContent || '').trim() === w;
      }, want, { timeout: 20000 });
    } catch (e) {
      assert.deepEqual(await badge(), { text: want, hidden: false }, what + ', saw ' + JSON.stringify(await badge()));
      throw e;
    }
  };
  const paste = async (ids) => {
    await p.click('#plPasteBtn').catch(() => {});
    await p.evaluate((list) => {
      const box = document.getElementById('plPasteBox');
      box.value = list.map((i) => 'https://www.youtube.com/watch?v=' + i).join('\n');
      box.dispatchEvent(new Event('input', { bubbles: true }));
      document.getElementById('plPasteAdd').click();
    }, ids);
    await p.waitForFunction((n) => {
      const q = document.getElementById('queueList');
      return !!(q && q.children.length >= n);
    }, ids.length, { timeout: 20000 });
  };
  const openFirstRow = async (id) => {
    await p.locator('#queueList > li').first().locator('.lib-open').click({ timeout: 20000 });
    await p.waitForFunction((want) => {
      const m = navigator.mediaSession.metadata;
      return !!m && m.title === want;
    }, fake.OEMBED_TITLE, { timeout: 20000 });
    assert.equal(await playing(), id, 'premise: the first queued link is the one playing');
  };

  const IDS = ['dQw4w9WgXcQ', '9bZkp7q19f0', 'kJQP7kiw5Fk'];

  // A queue of three: the window says where the video sits, and its own Next moves it.
  await paste(IDS);
  await openFirstRow(IDS[0]);
  await openWindow('queue of three');
  await waitBadge('1 of 3', 'the floating window says where in the queue the first link sits');

  await p.evaluate(() => { documentPictureInPicture.window.document.querySelector('.next').click(); });
  await p.waitForFunction((id) => (((document.querySelector('#frameBox iframe') || {}).src || '').match(/embed\/([A-Za-z0-9_-]+)/)?.[1]) === id, IDS[1], { timeout: 20000 });
  await waitBadge('2 of 3', 'the window follows the queue through its own Next');
  await closeWindow();
  await p.waitForFunction(() => { try { return !documentPictureInPicture.window; } catch (e) { return true; } }, null, { timeout: 10000 });

  // One video is not a queue: the badge hides rather than claiming a position. The queue is cut down to the playing row
  // with the app's own Remove chips rather than a second context, because a second context's page cannot open a Document
  // Picture-in-Picture window at all - measured, it is refused while the first context's page holds the browser.
  await p.locator('#queueList > li').nth(2).locator('.lib-act').click();
  await p.waitForTimeout(500);
  await p.locator('#queueList > li').nth(0).locator('.lib-act').click();
  await p.waitForFunction(() => document.querySelectorAll('#queueList > li').length === 1, null, { timeout: 10000 });
  assert.equal(await playing(), IDS[1], 'premise: the row left in the queue is the one playing');
  await openWindow('single video');
  await p.waitForTimeout(1500);
  const single = await badge();
  assert.ok(single && single.hidden === true, 'a single video shows no queue position in the window, saw ' + JSON.stringify(single));
  await closeWindow();

  console.log('PASS 13286: the floating window says 1 of 3 and 2 of 3 through its own Next, and a single video shows no position');
  process.exit(0);
}).catch((e) => { console.error('FAIL 13286: ' + e.message); process.exit(1); });
