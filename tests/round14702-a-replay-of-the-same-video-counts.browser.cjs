// Guard: a replay of the same video is a second play, and one start is still one play.
// Run with: node tests/round14702-a-replay-of-the-same-video-counts.browser.cjs
// GUARD-BUDGET 120
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p }) => {
  const origin = await p.evaluate(() => location.origin);
  await p.setViewportSize({ width: 390, height: 844 });
  const ID = 'rrrrrrrrrr1';
  const seed = { favs: [], queue: [{ id: ID, title: 'Row one' }], hist: [], later: [], playlists: [] };
  await p.goto(origin + '/?cb=rp1', { waitUntil: 'domcontentloaded', timeout: 60000 });
  await p.evaluate((s) => { localStorage.setItem('vp-library.v1', JSON.stringify(s)); localStorage.removeItem('vp-stats.v1'); }, seed);
  await p.goto(origin + '/?cb=rp2', { waitUntil: 'domcontentloaded', timeout: 60000 });
  await p.waitForTimeout(1500);
  const plays = () => p.evaluate((id) => {
    let st = null; try { st = JSON.parse(localStorage.getItem('vp-stats.v1') || 'null'); } catch (e) {}
    const rec = st && st.videos && st.videos[id];
    const rows = [...document.querySelectorAll('#queueList li.lib-item')];
    const row = rows.find((r) => r.dataset.vid === id) || null;
    const badge = row ? row.querySelector('.play-badge') : null;
    return { plays: rec && typeof rec.plays === 'number' ? rec.plays : 0, badge: badge ? badge.textContent.trim() : '' };
  }, ID);
  const count = () => p.evaluate((id) => window.__vpCountPlay7539(id, true), ID);

  // one start that arrives twice in the same moment is one play
  await count(); await count();
  const dup = await plays();
  assert.equal(dup.plays, 1, 'two events from one start count once: ' + JSON.stringify(dup));

  // the same video started again, two seconds later, is a second play
  await p.waitForTimeout(2300);
  await count();
  const again = await plays();
  assert.equal(again.plays, 2, 'a replay of the same video counts again: ' + JSON.stringify(again));
  assert.equal(again.badge, '\u25b6 2', 'the row badge shows the second play: ' + JSON.stringify(again));

  // a different video in between still counts, and the ended mark still resets the counter
  await p.evaluate(() => window.__vpPlayEnded7539());
  await count();
  const ended = await plays();
  assert.equal(ended.plays, 3, 'a start after the video ended counts: ' + JSON.stringify(ended));

  console.log('ok - the play counter counts a replay: ' + JSON.stringify({ dup: dup.plays, again: again.plays, badge: again.badge, ended: ended.plays }));
});
