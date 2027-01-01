const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  const dk = (d) => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  const ids = ['aaaaaaaaaaa', 'bbbbbbbbbbb', 'ccccccccccc', 'ddddddddddd', 'eeeeeeeeeee', 'fffffffffff', 'ggggggggggg', 'hhhhhhhhhhh', 'iiiiiiiiiii', 'jjjjjjjjjjj', 'kkkkkkkkkkk', 'lllllllllll'];
  const videos = {}; let total = 0;
  ids.forEach((id, i) => { videos[id] = { secs: 3600 - i * 100, plays: 12 - i, title: 'Video ' + (i + 1) }; total += 3600 - i * 100; });
  const days = {}; days[dk(new Date())] = total;
  await p.evaluate((s) => {
    localStorage.setItem('vp-stats.v1', JSON.stringify(s));
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
  }, { total, plays: 60, videos, days, hours: { 21: total } });
  await boot();
  const many = await p.evaluate(() => {
    const note = document.getElementById('statsListNote');
    return { hidden: note ? note.hidden : null, text: note ? note.textContent : null, rows: document.querySelectorAll('#statsList li').length };
  });
  assert.equal(many.rows, 5, 'the list shows five rows, got ' + many.rows);
  assert.equal(many.hidden, false, 'a note says the list is only the top five');
  assert.match(many.text, /Top 5 of 12 videos/, 'it names the five of twelve, got "' + many.text + '"');
  assert.match(many.text, /spreadsheet/, 'and says where the rest are, got "' + many.text + '"');
  // with only three videos there is nothing to explain away
  const three = { aaaaaaaaaaa: videos.aaaaaaaaaaa, bbbbbbbbbbb: videos.bbbbbbbbbbb, ccccccccccc: videos.ccccccccccc };
  await p.evaluate((s) => { localStorage.setItem('vp-stats.v1', JSON.stringify(s)); }, { total: 3600, plays: 3, videos: three, days, hours: { 21: 3600 } });
  await boot();
  const few = await p.evaluate(() => { const note = document.getElementById('statsListNote'); return { hidden: note ? note.hidden : null, text: note ? note.textContent : null }; });
  assert.equal(few.hidden, true, 'no note when every video fits, got "' + few.text + '"');
  console.log('PASS the top-videos list says it is the top 5 of 12 and stays quiet for 3');
});
