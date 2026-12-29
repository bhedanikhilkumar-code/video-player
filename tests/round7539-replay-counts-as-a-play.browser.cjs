const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  await p.evaluate(() => {
    localStorage.setItem('vp-stats.v1', JSON.stringify({ total: 0, plays: 0, videos: { aaaaaaaaaaa: { secs: 0, plays: 0, title: 'Loop song' }, bbbbbbbbbbb: { secs: 0, plays: 0, title: 'Other' } }, days: {}, hours: {} }));
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true, badgesSeed: true, badges: {} }));
  });
  await p.setViewportSize({ width: 390, height: 1200 });
  await boot();

  // Round 7539: a play was counted once per video per session, so playing a video to its end and
  // starting it again counted nothing. The count is one per start, not one per resume, and the
  // player's ended state clears the mark so the replay counts.
  const hook = await p.evaluate(() => ({ count: typeof window.__vpCountPlay7539, ended: typeof window.__vpPlayEnded7539 }));
  assert.equal(hook.count, 'function', 'the play counter is exposed for this test, got ' + JSON.stringify(hook.count));
  assert.equal(hook.ended, 'function', 'the ended mark is exposed for this test, got ' + JSON.stringify(hook.ended));

  const r = await p.evaluate(() => {
    const out = {};
    out.first = window.__vpCountPlay7539('aaaaaaaaaaa', true);
    out.resume = window.__vpCountPlay7539('aaaaaaaaaaa', true);
    out.paused = window.__vpCountPlay7539('aaaaaaaaaaa', false);
    window.__vpPlayEnded7539();
    out.replay = window.__vpCountPlay7539('aaaaaaaaaaa', true);
    out.other = window.__vpCountPlay7539('bbbbbbbbbbb', true);
    return out;
  });
  assert.equal(r.first, true, 'the first start counts, got ' + JSON.stringify(r));
  assert.equal(r.resume, false, 'a resume of the same video does not count again, got ' + JSON.stringify(r));
  assert.equal(r.paused, false, 'a paused state never counts, got ' + JSON.stringify(r));
  assert.equal(r.replay, true, 'a start after the video ended counts, got ' + JSON.stringify(r));
  assert.equal(r.other, true, 'a different video counts, got ' + JSON.stringify(r));

  await p.evaluate(() => { const b = document.getElementById('statsBtn'); if (b) b.click(); document.querySelectorAll('details').forEach((d) => { d.open = true; }); });
  await p.waitForTimeout(300);
  const out = await p.evaluate(() => ({
    total: ((document.getElementById('statsTotal') || {}).textContent || '').replace(/\s+/g, ' ').trim(),
    insight: ((document.getElementById('statsInsight') || {}).textContent || '').replace(/\s+/g, ' ').trim(),
    list: Array.from(document.querySelectorAll('#statsList .stats-li-nums')).map((e) => e.textContent),
  }));
  assert.match(out.total, /3 plays/, 'the total line counts three starts, got ' + JSON.stringify(out.total));
  assert.match(out.insight, /Most replayed: Loop song \(2 plays\)/, 'the replay makes the song the most replayed, got ' + JSON.stringify(out.insight));
  assert.ok(out.list.includes('2 plays'), 'the song row shows two plays, got ' + JSON.stringify(out.list));
});
