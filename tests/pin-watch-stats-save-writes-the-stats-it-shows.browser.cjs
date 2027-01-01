/* Pin (w19): with something watched, the watch-stats save writes the stats, in plain text.

   Nothing in tests/ touched this chip or its file. Measured today by watching a link through the fake player: the file is
   video-player-watch-stats.txt, it carries the same headings the card shows ("HD Video Player - Watch stats", "Total
   watched:", "Most watched:"), one line per most-watched video with its link underneath, and the app says "Watch stats
   saved as a text file".

   Two things here are worth failing on:
   - round 8512: the card builds its weekend line with non-breaking spaces, and the export replaces them with ordinary
     ones. A saved file carrying \u00a0 looks identical but a plain search for "15 min/day" finds nothing, so the guard
     asserts the file has none.
   - round 3421: the most-watched heading names the ten only when the list is cut. With one watched video it must stay
     plain "Most watched:", so a change that always appends "(top 10)" fails here.

   The numbers themselves (seconds, dates) depend on the clock, so this asserts the structure, not the counts.

   What this cannot see: ten or more watched videos, where the heading must take "(top 10)"; the goal lines; the channel
   and tag breakdowns. */
// GUARD-BUDGET: 120 s - measured 45 s alone on this one-CPU box (2027-01-01, lane w19); the browser default is 120 s.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  const fake = require('./fake-player-iframe.cjs');
  const play = require('./play-link.cjs');
  await p.evaluate(() => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
  });
  await boot();
  await fake.install(p);
  await play.playLink(p);
  // The app counts a play from the player's own state; wait for the store it keeps, not for a clock.
  await p.waitForFunction(() => {
    try { const v = JSON.parse(localStorage.getItem('vp-stats.v1') || '{}'); return !!v.plays; } catch (e) { return false; }
  }, null, { timeout: 30000 });
  await p.waitForTimeout(800);

  await p.evaluate(() => { document.querySelectorAll('.sec-collapsed').forEach((s) => { const t = s.querySelector('.sec-toggle'); if (t) t.click(); }); });
  await p.waitForTimeout(400);
  const chip = p.locator('#statsTxtBtn');
  assert.equal(await chip.count(), 1, 'premise: the watch-stats card must offer its save chip');

  await p.evaluate(() => {
    window.__toastsStats = [];
    const el = document.getElementById('vpToast');
    if (!el) return;
    new MutationObserver(() => {
      const x = (el.textContent || '').trim();
      if (x && window.__toastsStats[window.__toastsStats.length - 1] !== x) window.__toastsStats.push(x);
    }).observe(el, { childList: true, characterData: true, subtree: true });
  });

  const dlP = p.waitForEvent('download', { timeout: 20000 });
  // The card sits below the fold on this layout and Playwright's own click refuses an element outside the viewport
  // (measured: "element is outside of the viewport" on a run where every assertion before it had passed). The chip's own
  // click path is what matters, so it is pressed the way the app's other chips are in these guards.
  await p.evaluate(() => { const b = document.getElementById('statsTxtBtn'); if (!b) throw new Error('no #statsTxtBtn'); b.click(); });
  const dl = await dlP;
  const text = require('node:fs').readFileSync(await dl.path(), 'utf8');

  assert.equal(dl.suggestedFilename(), 'video-player-watch-stats.txt', 'the chip must name its file video-player-watch-stats.txt, it was "' + dl.suggestedFilename() + '"');
  assert.equal(text.indexOf('\u00a0'), -1, 'the saved file must be plain text - no non-breaking space anywhere (round 8512): ' + JSON.stringify(text.slice(Math.max(0, text.indexOf('\u00a0') - 30), text.indexOf('\u00a0') + 30)));
  assert.match(text, /^HD Video Player - Watch stats$|^HD Video Player - Watch stats\n/, 'the file must open with its title, it opened with ' + JSON.stringify(text.slice(0, 40)));
  assert.match(text, /Total watched: /, 'the file must carry the total the card shows, it read ' + JSON.stringify(text.slice(0, 200)));
  assert.match(text, /^Most watched:$/m, 'with one watched video the heading must stay plain "Most watched:", the file read ' + JSON.stringify(text.slice(0, 400)));
  const links = text.split('\n').filter((l) => /youtu\.be\//.test(l));
  assert.equal(links.length, 1, 'the one watched video must carry its link, the file held ' + links.length + ': ' + JSON.stringify(text));
  assert.equal(text.slice(-1), '\n', 'the file must end with a newline');

  const said = await p.evaluate(() => window.__toastsStats || []);
  assert.ok(said.indexOf('Watch stats saved as a text file') >= 0, 'the app must say what it saved, it said ' + JSON.stringify(said));
  assert.deepEqual(errors, []);
  console.log('PASS the watch-stats save writes the stats the card shows, in plain text');
});
