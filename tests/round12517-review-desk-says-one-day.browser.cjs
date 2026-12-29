// Round 12517: the review desk said "Next review in 1 days" on a card that is one day from its first review.
//
// The desk shows the next interval for a card before the person answers: days[step], and step 0 is 1 day. The sentence has one
// form, so the first card of every review read "Next review in 1 days". The Review reminders card next door has had the singular
// since it was written ("in 1 day"), and round 9786 fixed the same shape in the search card's left-out clause.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await p.evaluate(() => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [{ id: 'dQw4w9WgXcQ', title: 'fixture video' }], later: [], favs: [], hist: [], playlists: [] }));
    localStorage.setItem('vp-recall.v1', JSON.stringify([{ key: 'k1', q: 'What is a fifth?', a: 'Three semitones', video: '', title: '', t: 0, due: 0, step: 0 }]));
  });
  await boot();
  await p.waitForTimeout(1200);
  const opened = await p.evaluate(() => { const c = document.getElementById('reviewDesk261'); if (!c) return 'no card'; c.open = true; return 'opened'; });
  assert.equal(opened, 'opened', 'the review desk was there: ' + JSON.stringify(opened));
  await p.waitForTimeout(400);
  const started = await p.evaluate(() => { const b = document.getElementById('rvStart261'); if (!b) return 'no button'; if (b.disabled) return 'disabled'; b.click(); return 'started'; });
  assert.equal(started, 'started', 'the review started: ' + JSON.stringify(started));
  await p.waitForTimeout(600);
  const line = await p.evaluate(() => (document.getElementById('rvSchedule261') || {}).textContent || '');
  assert.ok(line.length > 0, 'the desk shows the next interval: ' + JSON.stringify(line));
  assert.ok(!/1 days/.test(line), 'the first review is not announced as "1 days": ' + JSON.stringify(line));
  assert.ok(/Next review in 1 day\b/.test(line), 'it reads "Next review in 1 day": ' + JSON.stringify(line));
  assert.deepEqual(errors, []);
  console.log('PASS the review desk says one day, not one days');
}).catch(e => { console.error(e); process.exitCode = 1; });
