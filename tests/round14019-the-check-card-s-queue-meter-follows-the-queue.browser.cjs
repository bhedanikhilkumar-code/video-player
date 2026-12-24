// Round 14019 (w19): the Library check card's queue meter follows the queue while the card is open.
// Measured before this round: with the card open and the queue empty it read "Queue: 0/50"; queue three videos and the
// card still read "Queue: 2/50" while the line under it said "3 videos in queue" - the meter repaints only when the
// card is opened, so the last add (and any add after that) is missing until the card is closed and opened again.
const R = '/home/sandbox/w19land/tests/';
const assert = require('node:assert/strict');

require(R + 'round538-harness.cjs')(async ({ p, boot }) => {
  const fake = require(R + 'fake-player-iframe.cjs');
  const play = require(R + 'play-link.cjs');
  await p.setViewportSize({ width: 390, height: 844 });
  await p.context().route('**/oembed**', (r) => r.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify({ title: 'Fake player video', author_name: 'Probe' }) }));
  await boot();
  await p.evaluate(() => { localStorage.clear(); localStorage.setItem('vp-tour.v1', '1'); localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true })); });
  await boot();
  await fake.install(p);

  const meter = () => p.evaluate(() => {
    const rows = [...document.querySelectorAll('#lcRows > *')].map((e) => e.textContent.trim());
    const q = rows.find((t) => /^Queue: \d+\/50$/.test(t)) || '';
    const qt = (document.getElementById('queueTime') || {}).textContent || '';
    return { meter: q, queueTime: qt.trim(), open: !!document.getElementById('libCheckCard') };
  });

  // the card is open before anything is queued
  await p.evaluate(() => { const c = document.getElementById('libCheckCard'); const s = c && c.querySelector('summary'); if (s && !c.open) s.click(); });
  await p.waitForTimeout(500);
  const empty = await meter();
  assert.equal(empty.meter, 'Queue: 0/50', 'an empty queue reads 0 in the card: ' + JSON.stringify(empty));

  for (const u of ['https://www.youtube.com/watch?v=aaaaaaaaaaa', 'https://www.youtube.com/watch?v=bbbbbbbbbbb', 'https://www.youtube.com/watch?v=ccccccccccc']) {
    await play.playLink(p, { url: u, installed: true });
    await p.waitForTimeout(600);
    await p.evaluate(() => { const b = document.getElementById('queueBtn'); if (b) b.click(); });
    await p.waitForTimeout(600);
  }
  const after = await meter();
  assert.ok(/3 videos in queue/.test(after.queueTime), 'the queue line counts three: ' + JSON.stringify(after));
  assert.equal(after.meter, 'Queue: 3/50', 'and the card says three while it is open: ' + JSON.stringify(after));

  // closing and reopening the card gives the same number
  await p.evaluate(() => { const c = document.getElementById('libCheckCard'); const s = c && c.querySelector('summary'); if (s && c.open) s.click(); });
  await p.waitForTimeout(300);
  await p.evaluate(() => { const c = document.getElementById('libCheckCard'); const s = c && c.querySelector('summary'); if (s && !c.open) s.click(); });
  await p.waitForTimeout(400);
  const reopened = await meter();
  assert.equal(reopened.meter, 'Queue: 3/50', 'a closed and reopened card says the same three: ' + JSON.stringify(reopened));

  // and so does a reload
  await boot();
  await p.waitForTimeout(1500);
  await p.evaluate(() => { const c = document.getElementById('libCheckCard'); const s = c && c.querySelector('summary'); if (s && !c.open) s.click(); });
  await p.waitForTimeout(500);
  const reloaded = await meter();
  assert.equal(reloaded.meter, 'Queue: 3/50', 'a reload says the same three: ' + JSON.stringify(reloaded));
  console.log('PASS queue-meter empty={"Queue: 0/50"} three=' + JSON.stringify(after) + ' reopened=' + JSON.stringify(reopened) + ' reloaded=' + JSON.stringify(reloaded));
  process.exit(0);
}).catch((e) => { console.log('FAILED ' + (e && e.message || e)); process.exit(1); });
