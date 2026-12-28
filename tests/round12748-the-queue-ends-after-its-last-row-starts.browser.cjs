// Round 12748 (queue lane): removing the playing row left the queue's "ends ~" clock earlier than its own last row's start.
// The queue's line sums the rows it holds and takes off the part of the playing video already watched - but only while
// the playing video's row is still in the queue. Remove that row and the video goes on playing while the total stops
// counting it, so the "ends ~" clock jumps earlier by exactly the time the video still has to run. The rows below keep
// their "starts ~" tags, which still include that time, so the line above can claim the queue ends before its own last
// row has started.
// The guard does not compare the clock to a stopwatch: it reads two things off the same screen - the last remaining
// row's "starts ~" tag and the queue's "ends ~" clock - and requires the end to be later than the start. That holds
// whatever the player reports about time, which is why it is the assertion to use here; the page's own numbers are the
// only instrument it needs.
// Measured on the tip, three ten-minute rows, the first playing with a minute of it left, then its row removed: "2
// videos in queue · about 20 min · ends ~12:06 PM" while its own last row was tagged "~11:57 AM" and runs ten minutes -
// a queue that ends four minutes before its last video is over.
// Run: NODE_PATH=/tmp/vp-test-tools/node_modules node tests/round12748-the-queue-ends-after-its-last-row-starts.browser.cjs
const assert = require('node:assert/strict');
const path = require('node:path');
const harness = require('./round538-harness.cjs');
const fake = require('./fake-player-iframe.cjs');
process.chdir(path.join(__dirname, '..'));

const minutesOf = (text) => {
  const m = String(text || '').match(/(\d{1,2}):(\d{2})\s*(AM|PM)/i);
  if (!m) return null;
  let h = Number(m[1]) % 12;
  if (/pm/i.test(m[3])) h += 12;
  return h * 60 + Number(m[2]);
};

(async () => {
  await harness(async ({ p }) => {
    await p.evaluate(() => {
      const pr = JSON.parse(localStorage.getItem('vp-prefs.v1') || '{}');
      pr.upnextSecs = 5; pr.autoCont = true;
      localStorage.setItem('vp-prefs.v1', JSON.stringify(pr));
      localStorage.setItem('vp-queue-modes.v1', JSON.stringify({ shuffle: false, repeat: false, auto: true }));
      const now = Date.now();
      const row = (id, title) => ({ id: id, title: title, ts: now, t: 0, dur: 600, done: false });
      localStorage.setItem('vp-library.v1', JSON.stringify({
        queue: [{ id: 'dQw4w9WgXcQ', title: 'Video A' }, { id: 'aqz-KE-bpKQ', title: 'Video B' },
                { id: 'jNQXAC9IVRw', title: 'Video C' }], favs: [], later: [],
        hist: [row('dQw4w9WgXcQ', 'Video A'), row('aqz-KE-bpKQ', 'Video B'), row('jNQXAC9IVRw', 'Video C')] }));
    });
    await p.reload({ waitUntil: 'domcontentloaded' });
    await p.waitForTimeout(1500);
    await fake.install(p);
    const read = () => p.evaluate(() => ({
      queueTime: (document.getElementById('queueTime') || {}).textContent || '',
      starts: [...document.querySelectorAll('#queueList .lib-item .q-start')].map((x) => x.textContent || ''),
      now: (document.getElementById('infoTitle') || {}).textContent || '',
      url: String((document.querySelector('#url, #linkInput, input[type="url"]') || {}).value || ''),
    }));

    await p.evaluate(() => { document.querySelector('#queueList .lib-item[data-vid="dQw4w9WgXcQ"] .lib-open').click(); });
    await p.waitForFunction(() => String((document.querySelector('#url, #linkInput, input[type="url"]') || {}).value || '').indexOf('dQw4w9') >= 0, null, { timeout: 20000 });
    await p.waitForTimeout(600);

    const before = await read();
    assert.equal(before.starts.length, 2, 'two rows after the playing one carry a start time (' + JSON.stringify(before.starts) + ')');
    // Round 16063 (w3-storage): the card names the video by the title the app fetched for that id - the harness answers the
    // oEmbed lookup with its own title, so the seed's "Video A" on the row is a placeholder the app replaces. The guard
    // reads the name the app fetched for that id, not the fake player's own document title and not the placeholder.
    assert.ok(before.url.indexOf('dQw4w9WgXcQ') >= 0, 'the video is the one that was opened (' + before.url + ')');
    assert.equal(before.now, fake.OEMBED_TITLE, 'and the card names it the way the app fetched it (' + before.now + ')');

    // The playing row goes; the video keeps playing, so the rows after it cannot start any sooner than they did.
    await p.evaluate(() => { document.querySelector('#queueList .lib-item[data-vid="dQw4w9WgXcQ"] .lib-act').click(); });
    await p.waitForTimeout(800);
    const after = await read();
    assert.equal(after.now, before.now, 'the video keeps playing after its row is removed (' + after.now + ')');
    assert.ok(after.url.indexOf('dQw4w9WgXcQ') >= 0, 'and the player still holds it (' + after.url + ')');
    assert.equal(after.starts.length, 2, 'and the two rows left still say when they start (' + JSON.stringify(after.starts) + ')');

    const ends = minutesOf(after.queueTime);
    const lastStart = minutesOf(after.starts[after.starts.length - 1]);
    assert.notEqual(ends, null, 'the queue says when it ends (' + after.queueTime + ')');
    assert.notEqual(lastStart, null, 'and the last row says when it starts (' + after.starts[after.starts.length - 1] + ')');
    // The last row is ten minutes long, so the queue cannot end before its start plus ten minutes. That comparison uses
    // only the page's own two numbers and a length the seed fixed, so it does not care what the player reports about time.
    assert.ok(ends >= lastStart + 10, 'the queue ends after its own last row has played: the end reads ' + after.queueTime + ', and that row starts ' + after.starts[after.starts.length - 1] + ' and runs ten minutes');
  });
  console.log('PASS round 12748: with the playing row removed, the queue\'s "ends ~" clock is still later than the start time of its own last row.');
})().catch((e) => { console.error('FAIL round 12748:', e && e.message); process.exit(1); });
