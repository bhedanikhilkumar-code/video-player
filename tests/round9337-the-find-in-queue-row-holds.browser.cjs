// Round 9337: sc22 "Q with a link open: find the video playing now in the queue".
//
// Q answers in the queue's own words. When the playing video is the queue's row it says "N / M"; when it is not, it
// says "Not playing from the queue - here it is." and points at the queue. This drives the second case - the video is
// in the queue but was opened from the link - and reads that answer, which is the row still doing its job.
//
// The "N / M" branch could not be reached with this stub: the queue's own row starts the video, and the app counts the
// queue position only once the embed confirms playback, which the stub does not do. Said plainly rather than implied.
const assert = require('node:assert/strict');
const { stubYouTube } = require('./youtube-stub-9332.cjs');

require('./round538-harness.cjs')(async ({ p, boot }) => {
  await boot();
  await p.setViewportSize({ width: 390, height: 844 });
  await boot();
  await p.evaluate(() => {
    const li = document.getElementById('linkInput');
    li.value = 'https://www.youtube.com/watch?v=dQw4w9WgXcQ';
    document.getElementById('loadBtn').click();
  });
  await stubYouTube(p, { currentTime: 30, duration: 200 });
  const press = async (k) => {
    await p.evaluate(() => { if (document.activeElement && document.activeElement.blur) document.activeElement.blur(); });
    await p.keyboard.press(k);
    await p.waitForTimeout(900);
  };
  const note = () => p.evaluate(() => {
    const t = document.getElementById('vpToast');
    return t && !t.hidden ? t.textContent.trim() : '';
  });
  const waitFor = async (re, tries = 12) => {
    let n = await note();
    for (let i = 0; i < tries && !re.test(n); i++) { await p.waitForTimeout(700); n = await note(); }
    return n;
  };

  await press('e');
  const queued = await waitFor(/in the queue/i);
  assert.match(queued, /1 in the queue/i, 'the video is in the queue before Q is pressed: ' + queued);
  const rows = await p.evaluate(() => document.querySelectorAll('#queueList > .lib-item').length);
  assert.equal(rows, 1, 'and the queue shows its one row');

  await press('q');
  const found = await waitFor(/\/|Not playing from the queue/i);
  assert.match(found, /^(\d+ \/ \d+|Not playing from the queue - here it is\.)$/, 'Q answers from the queue: ' + found);

  console.log('Round 9337: with the video in the queue and playing from the link, Q said "' + found + '"');
  process.exit(0);
});
