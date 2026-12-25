// Round 8827: the average per play refuses to divide a total that has no per-video time behind it.
//
// Round 8546 divided the per-video (YouTube-only) seconds by the play count, which is right while those records
// exist, and fell back to the mixed total when they did not. That fallback was the original defect in the one state
// it covered: a store with plays and no per-video rows printed a per-play average built from local watching.
//
// The state is reachable, measured through the picker rather than assumed: a fresh device importing a backup whose
// stats say 3600 seconds and 4 plays with no per-video rows lands in it, and before this round the card printed
// "Average per play: 15 min · 4 plays" for it. The line already refuses to show without three plays and a whole
// second, so needing per-video time is the same rule extended. The price, stated in the header: a store with plays
// and a total but no per-video rows used to show this line and now does not.
const assert = require('node:assert/strict');
const KEY = 'vp-stats.v1';
const dk = () => { const d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
const read = (p) => p.evaluate(() => {
  const e = document.getElementById('statsPerPlay'), t = document.getElementById('statsTotal');
  return { perPlay: e ? e.textContent : null, hidden: e ? e.hidden : null, total: t ? t.textContent : null };
});

require('./round445-harness.cjs')(async ({ p, boot, errors }) => {
  await boot();

  // The state, reached the way a person reaches it: a real backup file through the Import backup picker.
  await p.evaluate(() => { localStorage.removeItem('vp-stats.v1'); });
  const backup = { queue: [], favourites: [], later: [], playlists: [], history: [],
    stats: { total: 3600, plays: 4, videos: {}, days: { [dk()]: 3600 }, hours: { 21: 3600 } } };
  await p.locator('#libImportFile').setInputFiles({ name: 'backup.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(backup)) });
  await p.waitForTimeout(1500);
  const stored = await p.evaluate(({ KEY }) => { const st = JSON.parse(localStorage.getItem(KEY) || 'null');
    return st ? { total: st.total, plays: st.plays, rows: Object.keys(st.videos || {}).length } : null; }, { KEY });
  assert.ok(stored && stored.plays === 4 && stored.total === 3600 && stored.rows === 0, `the imported backup produced plays with no per-video rows (${JSON.stringify(stored)})`);
  const imported = await read(p);
  assert.equal(imported.hidden, true, 'the average line is not shown for a store with plays but no per-video time');
  assert.equal(imported.perPlay, '', `and it carries no figure at all (${JSON.stringify(imported.perPlay)})`);
  assert.ok(/1 hr/.test(imported.total || ''), `while the totals line still shows the hour that was restored (${imported.total})`);

  // The same state seeded directly, which is what an old or damaged store looks like without an import.
  await p.evaluate(({ KEY, k }) => localStorage.setItem(KEY, JSON.stringify({ total: 3600, plays: 4, videos: {}, days: { [k]: 3600 }, hours: { 21: 3600 } })), { KEY, k: dk() });
  await p.reload({ waitUntil: 'domcontentloaded' });
  await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 60000 });
  const seeded = await read(p);
  assert.equal(seeded.hidden, true, 'the seeded version hides the line too');
  assert.equal(seeded.perPlay, '', 'with no figure');

  // The line still works where it has something true to say: per-video time and three plays.
  await p.evaluate(({ KEY, k }) => localStorage.setItem(KEY, JSON.stringify({ total: 3600, plays: 4,
    videos: { aaaaaaaaaaa: { secs: 2400, plays: 4, title: 'A' }, bbbbbbbbbbb: { secs: 0, plays: 0, title: 'B' } },
    days: { [k]: 3600 }, hours: { 21: 3600 } })), { KEY, k: dk() });
  await p.reload({ waitUntil: 'domcontentloaded' });
  await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 60000 });
  const mixed = await read(p);
  assert.equal(mixed.hidden, false, 'a store with per-video time shows the line');
  assert.equal(mixed.perPlay, 'Average per play: 10 min \u00b7 4 YouTube plays', `and divides the per-video time, not the mixed total (${mixed.perPlay})`);
  assert.ok(/1 hr/.test(mixed.total || ''), 'while the total above it still carries both kinds of watching');

  // And a local-only watcher has nothing to divide: no plays, no line.
  await p.evaluate(({ KEY, k }) => localStorage.setItem(KEY, JSON.stringify({ total: 3600, plays: 0, videos: {}, days: { [k]: 3600 }, hours: { 21: 3600 } })), { KEY, k: dk() });
  await p.reload({ waitUntil: 'domcontentloaded' });
  await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 60000 });
  const localOnly = await read(p);
  assert.equal(localOnly.hidden, true, 'a local-only watcher has no average to show');
  assert.equal(localOnly.perPlay, '', 'and nothing is printed for them');

  assert.deepEqual(errors, [], 'no page errors');
  console.log('PASS round 8827: the average per play needs per-video time, so a store with plays and no rows (reachable by importing a backup) shows no average instead of dividing the mixed total by YouTube plays, and the line still works where it has a true figure');
});
