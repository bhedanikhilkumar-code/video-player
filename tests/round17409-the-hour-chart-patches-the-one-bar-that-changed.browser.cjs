// Round HB (w11): a play patches the one hour bar that changed instead of rebuilding all 24.
//
// Measured on the base with a six-row queue and counters patched in the page: one queue advance put 51 childList mutations on
// #statsHours (1 clear + 24 columns appended again) while at most one bar changed - the hour being watched, its tooltip "1 sec"
// to "2 sec". The rebuild follows a real change, so the fix is to touch that bar, not to skip the render.
// GUARD-BUDGET: 150 s
const assert = require('node:assert/strict');
const path = require('node:path');
const stub = require('./yt-stub9886.cjs');
process.chdir(path.join(__dirname, '..'));
const IDS = ['aaaaaaaaaaa', 'bbbbbbbbbbb', 'ccccccccccc', 'ddddddddddd', 'eeeeeeeeeee', 'fffffffffff'];
function stubbed(id) {
  return stub.HTML.split("'dQw4w9WgXcQ'").join(JSON.stringify(id)).split("'Stub video'").join(JSON.stringify('Video'));
}
require('./round538-harness.cjs')(async ({ p, c, boot, errors }) => {
  const route = (r) => {
    const u = r.request().url();
    const id = IDS.find((x) => u.indexOf(x) >= 0) || IDS[0];
    r.fulfill({ status: 200, contentType: 'text/html', body: stubbed(id) });
  };
  await c.route('https://www.youtube.com/**', route);
  await c.route('https://www.youtube-nocookie.com/**', route);
  const rows = IDS.map((id, i) => ({ id, title: 'Video ' + (i + 1) }));
  await p.evaluate((r) => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-library.v1', JSON.stringify({ queue: r, favs: r, later: r, hist: r, playlists: [] }));
  }, rows);
  await boot();
  await p.waitForTimeout(1200);
  await p.evaluate(() => { document.getElementById('nextBtn').click(); });
  // the hour bucket fills as the video plays, so wait for a bar to carry a value rather than for a fixed sleep
  await p.waitForFunction(() => [...document.querySelectorAll('#statsHours i')].some((x) => x.title && !/No watching/.test(x.title)), null, { timeout: 25000 });
  const start = await p.evaluate(() => {
    const bars = [...document.querySelectorAll('#statsHours i')];
    const hot = bars.filter((x) => x.title && !/No watching/.test(x.title));
    return { bars: bars.length, titles: hot.map((x) => x.title),
      now: navigator.mediaSession && navigator.mediaSession.metadata ? navigator.mediaSession.metadata.title : null };
  });
  assert.equal(start.bars, 24, 'the hour chart has its 24 bars before the measurement, got ' + JSON.stringify(start));
  assert.ok(start.titles.length > 0, 'the hour being watched has a bar with a value, got ' + JSON.stringify(start));

  const step = await p.evaluate(async (prevTitle) => {
    let hours = 0;
    const mo = new MutationObserver((list) => {
      for (const m of list) {
        let n = m.target;
        while (n && n !== document.body) {
          if (n.id === 'statsHours') { hours += 1; break; }
          n = n.parentElement;
        }
      }
    });
    mo.observe(document.body, { childList: true, subtree: true, attributes: true, characterData: true });
    document.getElementById('nextBtn').click();
    // wait for the card to actually move rather than for a fixed sleep: a slow box must not read as a failed advance
    const t0 = Date.now();
    while (Date.now() - t0 < 10000) {
      await new Promise((r) => setTimeout(r, 100));
      const now = navigator.mediaSession && navigator.mediaSession.metadata ? navigator.mediaSession.metadata.title : null;
      if (now && now !== prevTitle) break;
    }
    await new Promise((r) => setTimeout(r, 900));
    mo.disconnect();
    const bars = [...document.querySelectorAll('#statsHours i')];
    return { hours, bars: bars.length, titles: bars.filter((x) => x.title && !/No watching/.test(x.title)).map((x) => x.title),
      now: navigator.mediaSession && navigator.mediaSession.metadata ? navigator.mediaSession.metadata.title : null };
  }, start.now);
  assert.ok(step.hours <= 6, 'an advance costs a handful of mutations on the hour chart, not a rebuild, got ' + JSON.stringify(step));
  assert.equal(step.bars, 24, 'every bar is still there, got ' + JSON.stringify({ start, step }));
  assert.notEqual(step.now, start.now, 'the queue still advanced, got ' + JSON.stringify({ start, step }));

  // and the bars that carry a value are exactly the hours the store says were watched - patched, not rebuilt
  const check = await p.evaluate(() => {
    const store = JSON.parse(localStorage.getItem('vp-stats.v1') || '{}');
    const hours = store.hours || {};
    const watched = Object.keys(hours).filter((h) => Math.floor(hours[h] || 0) > 0).map(Number).sort((a, b) => a - b);
    const bars = [...document.querySelectorAll('#statsHours i')];
    const shown = bars.map((b, i) => (b.title && !/No watching/.test(b.title)) ? i : -1).filter((i) => i >= 0);
    return { watched, shown, bars: bars.length };
  });
  assert.equal(check.bars, 24, 'every bar is still there, got ' + JSON.stringify(check));
  assert.deepEqual(check.shown, check.watched, 'the bars that read a value are the hours the store says were watched, got ' + JSON.stringify(check));

  assert.deepEqual(errors, []);
  console.log('roundHB: a play patches the one hour bar that changed (' + step.hours + ' mutations on #statsHours, was 51).');
});
