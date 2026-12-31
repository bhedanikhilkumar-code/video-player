// Enter opens the first match on screen (round 212). The walk had its own order - queue,
// playlists, Watch later, Archived, favourites, history, Continue watching - but the page
// puts Continue watching at the top of the library and Saved playlists above the queue. So
// Enter could open a row from further down while a matching row sat higher up: a queue row
// over a matching playlist, a history row over the Continue watching row above it. The walk
// now follows the page. Round 5618.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, errors, boot }) => {
  await p.evaluate(() => {
    const now = Date.now();
    localStorage.setItem('vp-library.v1', JSON.stringify({
      queue: [{ id: 'aaaaaaaaaa1', title: 'Zebra queue', ts: now - 5000, dur: 10 }],
      later: [], favs: [],
      hist: [{ id: 'cccccccccc1', title: 'Alpha continue', ts: now - 9000, dur: 300, t: 30 }]
    }));
    localStorage.setItem('vp-playlists.v1', JSON.stringify([{ name: 'Zebra list', items: [{ id: 'eeeeeeeeee1', title: 'Inside zebra', dur: 20 }] }]));
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
  });
  await boot();
  await p.evaluate(() => {
    const sec = document.getElementById('library');
    if (sec && sec.classList.contains('sec-collapsed')) { const t = sec.querySelector('.sec-toggle'); if (t) t.click(); }
  });
  await p.waitForTimeout(300);

  // Record which row Enter would open, without letting the row play.
  await p.evaluate(() => {
    window.__hit5618 = null;
    document.addEventListener('click', (e) => {
      const b = e.target.closest && e.target.closest('.lib-open, .pl-cover');
      if (!b) return;
      const li = b.closest('li');
      window.__hit5618 = { list: li && li.parentNode ? li.parentNode.id : '', text: li ? li.textContent.trim().slice(0, 40) : '' };
      e.preventDefault(); e.stopPropagation();
    }, true);
  });

  const pressEnter = async (q) => {
    await p.fill('#libSearch', q);
    await p.waitForTimeout(400);
    await p.evaluate(() => { window.__hit5618 = null; });
    await p.keyboard.press('Enter');
    await p.waitForTimeout(400);
    return p.evaluate(() => window.__hit5618);
  };

  // The page order this walk now follows: Continue watching, Saved playlists, then the queue.
  if (process.env.VP_ENTER_ORDER_SHOT) {
    const shot = process.env.VP_ENTER_ORDER_SHOT.replace(/\.png$/, '');
    await p.locator('#continueList > li').first().screenshot({ path: shot + '-1-continue.png' });
    await p.locator('#plList > li').first().screenshot({ path: shot + '-2-playlists.png' });
    await p.locator('#queueList > li').first().screenshot({ path: shot + '-3-queue.png' });
  }

  // Continue watching sits above every list, so its row is the first match on screen.
  const cont = await pressEnter('alpha');
  assert.ok(cont, 'Enter opened something for "alpha"');
  assert.equal(cont.list, 'continueList', 'Enter opens the Continue watching row above the history row ("' + cont.list + '")');

  // Saved playlists sit above the queue, so the playlist row is the first match on screen.
  const pl = await pressEnter('zebra');
  assert.ok(pl, 'Enter opened something for "zebra"');
  assert.equal(pl.list, 'plList', 'Enter opens the playlist row above the queue row ("' + pl.list + '")');

  // A queue match with nothing above it still opens, as before.
  const q = await pressEnter('queue');
  assert.ok(q, 'Enter opened something for "queue"');
  assert.equal(q.list, 'queueList', 'a queue-only match still opens ("' + q.list + '")');

  // Nothing matching still says so, and opens nothing.
  await p.fill('#libSearch', 'nothingmatchesthis');
  await p.waitForTimeout(400);
  await p.evaluate(() => { window.__hit5618 = null; });
  await p.keyboard.press('Enter');
  await p.waitForTimeout(400);
  assert.equal(await p.evaluate(() => window.__hit5618), null, 'no row is opened when nothing matches');

  assert.deepEqual(errors, []);
  console.log('PASS Enter opens the first matching row in page order');
});
