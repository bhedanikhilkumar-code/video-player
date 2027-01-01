// GUARD-BUDGET: 90 s - measured against a 5 s default; it builds a real three-file queue and waits on the album by state.
// Run: node tests/round13200-the-album-says-where-in-the-queue-the-video-sits.browser.cjs
// Round 13200 (lane 13): the media session's album field carries the app's own name and nothing else, so a lock screen or a
// car display showing a queue of three says "HD Video Player" and gives no sign of where in that queue the video sits. The
// player already knows the position - localIndex into localFiles - so the album names it: "2 of 3". A single file, and
// anything playing outside a queue, keeps the name it has today, because a position in a queue of one is noise.
//
// The guard builds the queue the way a person does, by choosing three files, and then presses the app's own Next. It waits
// on the album itself rather than on a clock, and it asserts the queue it built first, so a file chooser that silently took
// one file cannot pass as a queue of three.
const assert = require('node:assert/strict');

const fixture = require('./round548-video-fixture.cjs');

require('./round538-harness.cjs')(async ({ p, boot }) => {
  const three = () => {
    const base = fixture();
    return ['First Video.mp4', 'Second Video.mp4', 'Third Video.mp4'].map((name) => ({ name, mimeType: base.mimeType, buffer: base.buffer }));
  };

  const album = () => p.evaluate(() => {
    const m = navigator.mediaSession.metadata;
    return m ? m.album : null;
  });
  const title = () => p.evaluate(() => {
    const m = navigator.mediaSession.metadata;
    return m ? m.title : null;
  });

  // Wait for the album to say what it should, and when it does not, fail with the value it does say: a bare timeout would
  // hide the one line that matters.
  const waitAlbum = async (want, what) => {
    try {
      await p.waitForFunction((w) => {
        const m = navigator.mediaSession.metadata;
        return !!m && m.album === w;
      }, want, { timeout: 20000 });
    } catch (e) {
      assert.equal(await album(), want, what + ', saw ' + (await album()));
      throw e;
    }
  };

  await boot();
  await p.locator('#lpFile').setInputFiles(three());
  await p.waitForFunction(() => window.lpVideo && lpVideo.readyState >= 2, null, { timeout: 60000 });
  const rows = await p.evaluate(() => {
    const q = document.getElementById('lpQueue');
    return q ? Array.from(q.querySelectorAll('li')).length : -1;
  });
  assert.equal(rows, 3, 'premise: the app holds a queue of three files');

  await p.evaluate(() => lpVideo.play().catch(() => {}));
  await waitAlbum('1 of 3', 'the album says where in the queue the first file sits');
  assert.equal(await title(), 'First Video', 'premise: the first file is the one playing');

  await p.evaluate(() => document.getElementById('lpNext').click());
  await waitAlbum('2 of 3', 'the album follows the queue through a Next');
  assert.equal(await title(), 'Second Video', 'premise: Next moved to the second file');

  // One file is not a queue: the field keeps the app's own name, because "1 of 1" says nothing a person needs.
  const page = await p.context().newPage();
  try {
    await page.goto(p.url(), { waitUntil: 'domcontentloaded' });
    await page.waitForFunction(() => !!document.getElementById('lpFile'), null, { timeout: 30000 });
    const one = fixture();
    await page.locator('#lpFile').setInputFiles([{ name: 'Quiet-map demo.mp4', mimeType: one.mimeType, buffer: one.buffer }]);
    await page.waitForFunction(() => window.lpVideo && lpVideo.readyState >= 2, null, { timeout: 60000 });
    await page.evaluate(() => lpVideo.play().catch(() => {}));
    await page.waitForFunction(() => {
      const m = navigator.mediaSession.metadata;
      return !!m && m.album === 'HD Video Player';
    }, null, { timeout: 20000 }).catch(async () => {
      const single = await page.evaluate(() => { const m = navigator.mediaSession.metadata; return m ? m.album : null; });
      assert.equal(single, 'HD Video Player', 'a single file keeps the app name in the album, saw ' + single);
    });
    const single = await page.evaluate(() => navigator.mediaSession.metadata.album);
    assert.equal(single, 'HD Video Player', 'a single file keeps the app name in the album, saw ' + single);
  } finally {
    await page.close().catch(() => {});
  }

  console.log('PASS 13200: the album says 1 of 3 and 2 of 3 through a Next, and a single file still reads HD Video Player');
  process.exit(0);
}).catch((e) => { console.error('FAIL 13200: ' + e.message); process.exit(1); });
