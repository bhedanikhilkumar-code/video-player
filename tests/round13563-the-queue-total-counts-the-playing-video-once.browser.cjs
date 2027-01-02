// GUARD-BUDGET: 60 s - one page load, one link load, no playback.
// Round NUM (lane 13): the queue total counts the playing video once.
const assert = require('node:assert/strict');

require('./round538-harness.cjs')(async ({ p, boot }) => {
  await boot();
  await p.evaluate(() => {
    const rows = [
      { id: 'dQw4w9WgXcQ', title: 'A', dur: 600 },
      { id: '9bZkp7q19f0', title: 'B', dur: 300 },
      { id: 'kJQP7kiw5Fk', title: 'C', dur: 300 },
      { id: 'aaaaaaaaaaa', title: 'D', dur: 0 }
    ];
    localStorage.setItem('vp-library.v1', JSON.stringify({
      hist: rows.map((r) => ({ id: r.id, title: r.title, dur: r.dur })),
      favs: [], later: [],
      queue: rows.map((r) => ({ id: r.id, title: r.title }))
    }));
  });
  await p.reload();
  await p.waitForTimeout(1200);
  await p.locator('#linkInput').fill('https://youtu.be/dQw4w9WgXcQ');
  await p.locator('#loadBtn').click();
  await p.waitForTimeout(4000);
  const out = await p.evaluate(() => ({
    text: (document.getElementById('queueTime') || {}).textContent.trim(),
    q: window.__vpQPosInfo356 ? window.__vpQPosInfo356() : null,
    cur: window.lpVideo ? window.lpVideo.currentTime : null,
  }));
  assert.equal(out.q.pos, 1, 'the first row of the queue is the one playing, saw ' + JSON.stringify(out.q));
  assert.ok(out.cur === 0 || out.cur === null, 'and it has not played any time yet, so nothing of it has been watched, saw ' + out.cur);
  assert.ok(out.text.indexOf('about 20 min') >= 0,
    'the three known lengths are 10 + 5 + 5 minutes, so the queue runs about 20 minutes, saw ' + JSON.stringify(out.text));
  assert.ok(out.text.indexOf('4 videos in queue') >= 0,
    'the queue holds four rows, so the card counts four, saw ' + JSON.stringify(out.text));
  assert.ok(out.text.indexOf('3 of 4 lengths known') >= 0,
    'and it still says one of four lengths is unknown - three known, four rows - saw ' + JSON.stringify(out.text));
  assert.equal(out.text.indexOf('4 of 4 lengths known'), -1,
    'the row with no length is not counted as known, saw ' + JSON.stringify(out.text));
  assert.equal(out.text.indexOf('2 of 4 lengths known'), -1,
    'and the playing video is not dropped from the known count, saw ' + JSON.stringify(out.text));
  console.log('PASS NUM: a queue whose playing video has not started counts it once - "about 20 min · 3 of 4 lengths known"');
}).catch((e) => { console.error('FAIL NUM: ' + e.message); process.exit(1); });
