// Round 5642 made the cards' Copy list follow the search but missed the queue's own Copy list and
// text file: with a search showing one row they still copied every stored queue row, the hidden
// ones included. Both take the rows on screen now, numbered from one.
// Round 5649.
const assert = require('node:assert/strict');
const fs = require('node:fs');
require('./round538-harness.cjs')(async ({ p, c, errors, boot }) => {
  await c.grantPermissions(['clipboard-read', 'clipboard-write']);
  await p.evaluate(() => {
    const now = Date.now();
    const mk = (id, t) => ({ id, title: t, dur: 600, ts: now - 10 });
    localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [mk('qqqqqqqqqq1', 'Queue jazz one'), mk('qqqqqqqqqq2', 'Queue piano two')], later: [], favs: [], hist: [] }));
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
  });
  await boot();
  await p.evaluate(() => { const s = document.getElementById('library'); if (s && s.classList.contains('sec-collapsed')) { const t = s.querySelector('.sec-toggle'); if (t) t.click(); } });
  await p.waitForTimeout(800);
  const clip = () => p.evaluate(() => navigator.clipboard.readText());
  const grab = async (id) => {
    const [dl] = await Promise.all([p.waitForEvent('download', { timeout: 8000 }), p.evaluate((i) => document.getElementById(i).click(), id)]);
    return fs.readFileSync(await dl.path(), 'utf8');
  };

  await p.fill('#libSearch', 'jazz');
  await p.waitForTimeout(800);
  await p.evaluate(() => document.getElementById('copyQueueBtn').click());
  await p.waitForTimeout(600);
  let text = await clip();
  assert.ok(/Queue jazz one/.test(text), 'the clipboard holds the match (' + text.slice(0, 80) + ')');
  assert.ok(!/Queue piano two/.test(text), 'and not the hidden queue row (' + text.slice(0, 140) + ')');
  assert.ok(/^1\. /.test(text), 'numbered from one (' + text.slice(0, 40) + ')');

  text = await grab('queueTxtBtn');
  assert.ok(/Queue jazz one/.test(text) && !/Queue piano two/.test(text), 'the text file lists the match only (' + text.slice(0, 140) + ')');

  // Clearing the search puts the whole queue back in reach.
  await p.fill('#libSearch', '');
  await p.waitForTimeout(800);
  await p.evaluate(() => document.getElementById('copyQueueBtn').click());
  await p.waitForTimeout(600);
  text = await clip();
  assert.ok(/Queue jazz one/.test(text) && /Queue piano two/.test(text), 'with no search the whole queue copies (' + text.slice(0, 140) + ')');

  assert.deepEqual(errors, []);
  console.log('PASS the queue Copy list and text file follow the search');
});
