// GUARD-BUDGET: 70 s - one boot, one reload, one link load, a countdown and a queue removal.
// Round 13625 (lane 13): the countdown a screen reader hears names the video that will actually play.
//
// Round 12513 stopped the up-next countdown from being a live region, because a ten-second countdown read ten sentences. The
// line is now said once - but it is written once too, while round 3266 made the visible bar re-peek every second. So a queue
// edit during the countdown left the spoken line naming a video that will not play, and a blind person cannot see the bar
// correcting it. Measured on the tip: the bar said "Next in 2s: Three" and the spoken line still said "Next in 5s: Two".
const assert = require('node:assert/strict');

const read = (p) => p.evaluate(() => ({
  bar: document.getElementById('upnextBar').hidden ? null : document.getElementById('upnextT').textContent.trim(),
  sr: (document.getElementById('upnextSr') || {}).textContent || '',
}));
const nameOf = (line) => { const m = /:\s*(.+)$/.exec(line || ''); return m ? m[1].trim() : ''; };

require('./round538-harness.cjs')(async ({ p, boot }) => {
  await boot();
  await p.evaluate(() => localStorage.setItem('vp-library.v1', JSON.stringify({
    hist: [], favs: [], later: [], queue: [{ id: 'dQw4w9WgXcQ', title: 'One' }, { id: '9bZkp7q19f0', title: 'Two' }, { id: 'kJQP7kiw5Fk', title: 'Three' }],
  })));
  await p.reload();
  await p.waitForTimeout(1400);
  await p.locator('#linkInput').fill('https://youtu.be/dQw4w9WgXcQ');
  await p.locator('#loadBtn').click();
  await p.waitForTimeout(4500);
  await p.evaluate(() => {
    const f = document.querySelector('iframe');
    window.dispatchEvent(new MessageEvent('message', { data: { event: 'onStateChange', info: 0 }, origin: 'https://www.youtube.com', source: f.contentWindow }));
  });
  await p.waitForTimeout(1200);
  let s = await read(p);
  assert.ok(s.bar && /Next in/.test(s.bar), 'the countdown bar is showing, saw ' + JSON.stringify(s));
  assert.equal(nameOf(s.sr), nameOf(s.bar), 'the spoken line names the same video as the bar at the start, saw ' + JSON.stringify(s));

  const removed = await p.evaluate((wanted) => {
    const b = Array.from(document.querySelectorAll('[aria-label^="Remove:"]')).find((x) => x.getAttribute('aria-label').slice(8).trim() === wanted);
    if (!b) return false;
    b.click();
    return true;
  }, nameOf(s.bar));
  assert.ok(removed, 'the row the bar names can be removed from the queue, saw ' + JSON.stringify(s.bar));
  await p.waitForTimeout(1700);
  s = await read(p);
  assert.ok(s.bar && /Next in/.test(s.bar), 'the countdown is still running after the removal, saw ' + JSON.stringify(s));
  assert.equal(nameOf(s.sr), nameOf(s.bar),
    'a queue edit during the countdown is said again, so the spoken line names the video that will play, bar ' + JSON.stringify(s.bar) + ' spoken ' + JSON.stringify(s.sr));
  console.log('up-next countdown: the spoken line follows the queue, bar ' + JSON.stringify(s.bar));
}).catch((e) => { console.error('GUARD FAILED: ' + (e && e.message)); process.exit(1); });
