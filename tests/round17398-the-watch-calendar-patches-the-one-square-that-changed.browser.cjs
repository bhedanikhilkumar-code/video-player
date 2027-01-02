// Round 17398 (w11): a play patches the one calendar square that changed instead of rebuilding all 103 of them.
//
// Measured on the base with a six-row queue and counters patched in the page: one queue advance put 104 childList mutations on
// #statsCal (1 clear + 103 appends) and 51 on #statsHours, while exactly one square changed - the today square, "1 sec" to
// "2 sec". The rebuild follows a real change, so the fix is to touch that square, not to skip the render.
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
  // a first play puts today on the calendar, so there is a grid to patch
  await p.evaluate(() => { document.getElementById('nextBtn').click(); });
  await p.waitForTimeout(1600);
  const start = await p.evaluate(() => {
    const cells = [...document.querySelectorAll('#statsCal i')];
    const today = cells.filter((x) => /\btoday\b/.test(x.className));
    return { cells: cells.length, todayTitle: today.length === 1 ? today[0].title : null,
      now: navigator.mediaSession && navigator.mediaSession.metadata ? navigator.mediaSession.metadata.title : null };
  });
  assert.ok(start.cells > 7, 'the calendar is drawn before the measurement, got ' + JSON.stringify(start));
  assert.ok(start.todayTitle, 'exactly one square is marked today, got ' + JSON.stringify(start));

  const step = await p.evaluate(async () => {
    let cal = 0, touched = 0;
    const mo = new MutationObserver((list) => {
      for (const m of list) {
        let n = m.target;
        while (n && n !== document.body) {
          if (n.id === 'statsCal') { cal += 1; if (m.type !== 'childList') touched += 1; break; }
          n = n.parentElement;
        }
      }
    });
    mo.observe(document.body, { childList: true, subtree: true, attributes: true, characterData: true });
    document.getElementById('nextBtn').click();
    await new Promise((r) => setTimeout(r, 1600));
    mo.disconnect();
    const cells = [...document.querySelectorAll('#statsCal i')];
    const today = cells.filter((x) => /\btoday\b/.test(x.className));
    return { cal, touched, cells: cells.length, todayTitle: today.length === 1 ? today[0].title : null,
      now: navigator.mediaSession && navigator.mediaSession.metadata ? navigator.mediaSession.metadata.title : null };
  });
  assert.ok(step.cal <= 8, 'an advance costs a handful of mutations on the calendar, not a rebuild, got ' + JSON.stringify(step));
  assert.equal(step.cells, start.cells, 'every square is still there, got ' + JSON.stringify({ start, step }));
  assert.notEqual(step.now, start.now, 'the queue still advanced, got ' + JSON.stringify({ start, step }));
  // and a value a person can read still lands on the square, patched rather than rebuilt: watching adds seconds while it plays
  await p.waitForTimeout(2600);
  const later = await p.evaluate(async () => {
    let cal = 0;
    const mo = new MutationObserver((list) => {
      for (const m of list) { let n = m.target; while (n && n !== document.body) { if (n.id === 'statsCal') { cal += 1; break; } n = n.parentElement; } }
    });
    mo.observe(document.body, { childList: true, subtree: true, attributes: true, characterData: true });
    document.getElementById('nextBtn').click();
    await new Promise((r) => setTimeout(r, 1600));
    mo.disconnect();
    const today = [...document.querySelectorAll('#statsCal i')].filter((x) => /\btoday\b/.test(x.className));
    return { cal, todayTitle: today.length === 1 ? today[0].title : null };
  });
  assert.ok(later.cal <= 8 && later.todayTitle && later.todayTitle !== step.todayTitle,
    'a square whose value changed is patched and reads the new value, got ' + JSON.stringify({ step, later }));

  assert.deepEqual(errors, []);
  console.log('round17398: a play patches the one calendar square that changed (' + step.cal + ' mutations on #statsCal, was 104).');
});
