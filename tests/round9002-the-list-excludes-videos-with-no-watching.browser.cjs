/* Round 9002: "Most watched" lists videos that were watched, and its count says how many there are.

   A video opened and closed straight away holds a play but no whole second of watching. It sat in the
   list - ranked by zero seconds, printed "No watching" or a bare play count - while the note above it
   counted it in "Top 5 of N videos". Round 7557 took exactly that row off the share cards and round 3484
   took "0 sec" off the row; the list kept the video itself. The list and its count are the videos with a
   whole second of watching now, which is what "Most watched" means. */
const assert = require('node:assert/strict');

require('./round538-harness.cjs')(async ({ p, boot }) => {
  await p.clock.install({ time: new Date('2027-05-15T20:30:00') });
  await p.setViewportSize({ width: 390, height: 1200 });
  await p.evaluate(() => {
    const key = (d) => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
    const days = {};
    for (let i = 0; i < 10; i++) { const d = new Date('2027-05-15T20:30:00'); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() - i); days[key(d)] = 600; }
    // Seven videos with a whole second of watching, two that were opened and closed (one of them three
    // times), so a list that counts plays or records would put a never-watched video in the top five.
    const videos = {};
    const titles = ['Alpha', 'Bravo', 'Charlie', 'Delta', 'Echo', 'Foxtrot', 'Golf'];
    titles.forEach((t, i) => { videos['vid' + i + 'aaaaaaa'] = { secs: 600 + i * 60, plays: 2, title: t }; });
    videos['vid9zeroaaa'] = { secs: 0, plays: 3, title: 'Never watched' };
    videos['vid9halfaaa'] = { secs: 0.4, plays: 1, title: 'Opened once' };
    localStorage.clear(); localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true, badgesSeed: true, badges: {} }));
    localStorage.setItem('vp-stats.v1', JSON.stringify({ total: 6000, plays: 17, firstDay: Object.keys(days).sort()[0], videos, days, hours: { 20: 6000 } }));
    // The two never-watched videos are in history, which is where a person looks for them - this round
    // ranks videos, it does not hide one.
    localStorage.setItem('vp-library.v1', JSON.stringify({ hist: [
      { id: 'vid9zeroaaa', title: 'Never watched', ts: 1778000000000, t: 0, dur: 0, done: false },
      { id: 'vid9halfaaa', title: 'Opened once', ts: 1777900000000, t: 0, dur: 0, done: false },
      { id: 'vid0aaaaaaa', title: 'Alpha', ts: 1777800000000, t: 600, dur: 600, done: true }
    ], favs: [], later: [], queue: [] }));
  });
  await boot();
  const out = await p.evaluate(async () => {
    const b = document.getElementById('statsBtn'); if (b) b.click();
    document.querySelectorAll('details').forEach((d) => { d.open = true; });
    await new Promise((r) => setTimeout(r, 400));
    const rows = Array.from(document.querySelectorAll('#statsList li')).map((e) => e.textContent.replace(/\s+/g, ' ').trim());
    const note = document.getElementById('statsListNote');
    const hist = document.getElementById('histList');
    return { rows, note: note && !note.hidden ? note.textContent.replace(/\s+/g, ' ').trim() : '(hidden)', hist: hist ? hist.textContent.replace(/\s+/g, ' ').trim() : '' };
  });

  assert.equal(out.rows.length, 5, 'the list is not five rows: ' + JSON.stringify(out.rows));
  for (const bad of ['Never watched', 'Opened once', 'No watching']) {
    assert.ok(!out.rows.some((r) => r.indexOf(bad) !== -1), 'a video with no whole second of watching is in Most watched: ' + JSON.stringify(out.rows));
  }
  assert.match(out.note, /^Top 5 of 7 videos\. The spreadsheet has all of them\.$/, 'the note counts videos the list cannot show: ' + JSON.stringify(out.note));
  // Seven videos at 600, 660, ... 960 seconds: Golf holds the most and must still head the list.
  assert.match(out.rows[0], /^Golf/, 'the ranking changed: ' + JSON.stringify(out.rows[0]));
  // The count and the list are the same set, and the videos this round leaves out of the ranking are
  // still where a person looks for them.
  const counted = Number((out.note.match(/^Top 5 of (\d+) videos/) || [])[1]);
  assert.ok(counted >= out.rows.length, 'the note counts fewer videos than the list shows: ' + JSON.stringify([counted, out.rows.length]));
  for (const title of ['Never watched', 'Opened once']) {
    assert.ok(out.hist.indexOf(title) !== -1, 'a video left out of the ranking is missing from history too: ' + title + ' in ' + JSON.stringify(out.hist.slice(0, 120)));
  }

  console.log('ROWS ' + JSON.stringify(out.rows));
  console.log('NOTE ' + JSON.stringify(out.note));
  console.log('PASS 8556: Most watched lists videos with watching, and its count matches the list');
});
