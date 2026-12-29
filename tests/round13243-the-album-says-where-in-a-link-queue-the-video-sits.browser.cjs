// GUARD-BUDGET: 90 s - measured against a 5 s default; it builds a queue of three links and waits on the album by state.
// Run: node tests/round13243-the-album-says-where-in-a-link-queue-the-video-sits.browser.cjs
// Round 13243 (lane 13): round 13200 put the local queue's position in the media session's album field - "2 of 3" - and left
// the link path writing the app's own name, because a link's session could not be driven at all until 13223 taught the fake
// player to answer the oEmbed lookup the app names a link with. With that answered, a queued link is a video the app can
// name, so its album can say where in the queue it sits, the same as a local file's.
//
// The guard builds the queue through the app's own paste box, opens the first row, and presses the app's own Next, waiting
// on the album itself rather than on a clock. A single link keeps the app's own name, because a position in a queue of one
// is noise.
const assert = require('node:assert/strict');
const fake = require('./fake-player-iframe.cjs');

require('./round538-harness.cjs')(async ({ p, boot }) => {
  await fake.install(p);
  await boot();

  const album = () => p.evaluate(() => { const m = navigator.mediaSession.metadata; return m ? m.album : null; });
  const playing = () => p.evaluate(() => ((document.querySelector('#frameBox iframe') || {}).src || '').match(/embed\/([A-Za-z0-9_-]+)/)?.[1] || null);
  const waitAlbum = async (want, what) => {
    try {
      await p.waitForFunction((w) => {
        const m = navigator.mediaSession.metadata;
        return !!m && m.album === w;
      }, want, { timeout: 20000 });
    } catch (e) {
      assert.equal(await album(), want, what + ', saw ' + JSON.stringify(await album()));
      throw e;
    }
  };

  const IDS = ['dQw4w9WgXcQ', '9bZkp7q19f0', 'kJQP7kiw5Fk'];
  await p.click('#plPasteBtn').catch(() => {});
  await p.evaluate((ids) => {
    const box = document.getElementById('plPasteBox');
    box.value = ids.map((i) => 'https://www.youtube.com/watch?v=' + i).join('\n');
    box.dispatchEvent(new Event('input', { bubbles: true }));
    document.getElementById('plPasteAdd').click();
  }, IDS);
  await p.waitForFunction((n) => {
    const q = document.getElementById('queueList');
    return !!(q && q.children.length >= n);
  }, IDS.length, { timeout: 20000 });
  // The rows carry the video's name once the lookup answers, not its id, so the first row is the one to open and the id it
  // plays is asserted straight after.
  await p.locator('#queueList > li').first().locator('.lib-open').click({ timeout: 20000 });
  await p.waitForFunction((want) => {
    const m = navigator.mediaSession.metadata;
    return !!m && m.title === want;
  }, fake.OEMBED_TITLE, { timeout: 20000 });
  assert.equal(await playing(), IDS[0], 'premise: the first queued link is the one playing');
  await waitAlbum('1 of 3', 'the album says where in the queue the first link sits');

  await p.evaluate(() => document.getElementById('nextBtn').click());
  await p.waitForFunction((id) => (((document.querySelector('#frameBox iframe') || {}).src || '').match(/embed\/([A-Za-z0-9_-]+)/)?.[1]) === id, IDS[1], { timeout: 20000 });
  await waitAlbum('2 of 3', 'the album follows the queue through a Next');

  // One link is not a queue: the field keeps the app's own name.
  // A fresh context, because the queue is stored: a new page in this one would inherit the three links and be a queue of
  // three, not a single link.
  const ctx = await p.context().browser().newContext();
  const page = await ctx.newPage();
  try {
    await fake.install(page);
    await page.goto(p.url(), { waitUntil: 'domcontentloaded' });
    await page.waitForFunction(() => !!document.getElementById('plPasteBtn'), null, { timeout: 30000 });
    await page.click('#plPasteBtn').catch(() => {});
    await page.evaluate(() => {
      const box = document.getElementById('plPasteBox');
      box.value = 'https://www.youtube.com/watch?v=kJQP7kiw5Fk';
      box.dispatchEvent(new Event('input', { bubbles: true }));
      document.getElementById('plPasteAdd').click();
    });
    await page.waitForFunction(() => document.querySelectorAll('#queueList > li').length >= 1, null, { timeout: 20000 });
    await page.locator('#queueList > li').first().locator('.lib-open').click({ timeout: 20000 });
    await page.waitForFunction((want) => {
      const m = navigator.mediaSession.metadata;
      return !!m && m.title === want;
    }, fake.OEMBED_TITLE, { timeout: 20000 });
    const single = await page.evaluate(() => { const m = navigator.mediaSession.metadata; return m ? m.album : null; });
    assert.equal(single, 'HD Video Player', 'a single link keeps the app name in the album, saw ' + JSON.stringify(single));
  } finally {
    await page.close().catch(() => {});
    await ctx.close().catch(() => {});
  }

  console.log('PASS 13243: a link queue says 1 of 3 and 2 of 3 through a Next, and a single link still reads HD Video Player');
  process.exit(0);
}).catch((e) => { console.error('FAIL 13243: ' + e.message); process.exit(1); });
