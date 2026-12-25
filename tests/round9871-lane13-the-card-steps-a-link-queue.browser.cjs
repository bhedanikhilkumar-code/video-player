// Run with: node tests/round9871-lane13-the-card-steps-a-link-queue.browser.cjs
//
// Round 9871 (lane 13): the lock screen's next and previous do what the page's own Next and Previous do.
//
// Rounds 9863 to 9865 gave a link the card's play, pause, seek, position and state, and left previous and next out
// because "next" at the end of a queue is a decision. The page already answers it: #nextBtn calls playNext() and says
// "That was the last video in the queue." when there is nothing to step to, and #prevQueueBtn adopts the playing row
// and steps back. So the card's two buttons click those two chips and nothing else - the card cannot disagree with the
// page, including at the ends.
//
// Measured before this round: a link registered no previoustrack and no nexttrack handler at all.
const assert = require('node:assert/strict');
const stub = require('./yt-stub9886.cjs');

const html = (id, title) => stub.HTML.split("'dQw4w9WgXcQ'").join(JSON.stringify(id)).split("'Stub video'").join(JSON.stringify(title));

require('./round538-harness.cjs')(async ({ p, c, boot, errors }) => {
  await p.addInitScript(() => {
    window.__msH = {};
    const ms = navigator.mediaSession;
    const sah = ms.setActionHandler.bind(ms);
    ms.setActionHandler = (a, h) => { window.__msH[a] = h || null; try { return sah(a, h); } catch (e) {} };
  });
  const A = 'aaaaaaaaaaa', B = 'bbbbbbbbbbb';
  await c.route('https://www.youtube.com/**', (r) => {
    const u = r.request().url();
    r.fulfill({ status: 200, contentType: 'text/html', body: html(u.indexOf(B) >= 0 ? B : A, u.indexOf(B) >= 0 ? 'Video B' : 'Video A') });
  });
  await c.route('https://www.youtube-nocookie.com/**', (r) => {
    const u = r.request().url();
    r.fulfill({ status: 200, contentType: 'text/html', body: html(u.indexOf(B) >= 0 ? B : A, u.indexOf(B) >= 0 ? 'Video B' : 'Video A') });
  });
  await boot();
  // a queue of two, played from its first row
  await p.evaluate(([a, b]) => {
    document.getElementById('linkInput').value = 'https://youtu.be/' + a + ' https://youtu.be/' + b;
    document.getElementById('queueBtn').click();
  }, [A, B]);
  // the paste plays the first row on its own; clicking the row's container afterwards is NOT the way to start a
  // queued video (measured 2026-12-17: it leaves the page's own Next a no-op), so the row's own open button is used
  await p.waitForTimeout(800);
  await p.evaluate(() => {
    const row = document.querySelector('#queueList li .lib-open');
    if (row) row.click();
  });
  await p.waitForTimeout(3500);

  const card = () => p.evaluate(() => { const m = navigator.mediaSession.metadata; return m ? m.title : null; });
  const has = (n) => p.evaluate((x) => typeof window.__msH[x] === 'function', n);
  const call = (n) => p.evaluate((x) => { const h = window.__msH[x]; if (typeof h !== 'function') throw new Error('no ' + x); h(); }, n);

  assert.equal(await card(), 'Video A', 'the first video of the queue is playing');
  assert.equal(await has('nexttrack'), true, 'the card carries a next button for a link');
  await call('nexttrack');
  await p.waitForTimeout(3500);
  assert.equal(await card(), 'Video B', 'and it stepped the queue the way the page\'s own Next does');

  assert.equal(await has('previoustrack'), true, 'the card carries a previous button for a link');
  await call('previoustrack');
  await p.waitForTimeout(3500);
  assert.equal(await card(), 'Video A', 'and previous stepped back the way the page\'s own Previous does');

  assert.deepEqual(errors, []);
  console.log('PASS the card\'s next and previous step a link queue the way the page\'s own chips do.');
}).catch((e) => { console.error(e); process.exitCode = 1; });
