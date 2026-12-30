/* Round 15202 (w3-storage): the automatic restore point names the point it dropped, the way the save chip does. */
require('./round538-harness.cjs')(async ({ p }) => {
  const assert = require('node:assert/strict');
  const boot = async () => { await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 60000 }); await p.waitForTimeout(1200); };
  const seed = async (points, lib) => p.evaluate(({ points, lib }) => {
    localStorage.clear(); sessionStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-library.v1', JSON.stringify(lib));
    if (points.length) localStorage.setItem('vp-restorepoints.v1', JSON.stringify(points));
  }, { points, lib });
  const now = Date.now();
  const mk = (ts, title, kind) => ({ ts, kind: kind || 'manual', d: { queue: [{ id: 'dQw4w9WgXcQ', title }], favs: [], later: [], playlists: [] } });

  // Pass 1: the card is full (six points) and the app takes its automatic point on the first open of a day. That save
  // pushes the oldest point out, and before this round the card said nothing at all about it.
  // Newest first, exactly the order the app itself writes (a save unshifts, the trim sorts by date), so the point the
  // trim reaches last is the oldest one a person actually took.
  const six = [mk(now - 9 * 60000, 'KEEP')];
  for (let i = 0; i < 5; i++) six.push(mk(now - (6 - i) * 60000, 'V' + i));
  six.sort((a, b) => b.ts - a.ts);
  await seed(six, { queue: [{ id: 'dQw4w9WgXcR', title: 'CURQ' }], favs: [], later: [], hist: [] });
  await p.reload({ waitUntil: 'load' });
  await boot();
  const one = await p.evaluate(() => {
    let v = []; try { v = JSON.parse(localStorage.getItem('vp-restorepoints.v1') || '[]'); } catch (e) {}
    return {
      n: v.length,
      kept: v.some(x => ((x.d && x.d.queue) || []).some(q => q.title === 'KEEP')),
      auto: v.some(x => x.kind === 'auto'),
      msg: ((document.getElementById('rpMsg') || {}).textContent || '').replace(/\s+/g, ' ').trim(),
      rows: document.querySelectorAll('#rpRows > *').length
    };
  });
  assert.equal(one.n, 6, 'the card still holds six points after the automatic save');
  assert.equal(one.auto, true, 'the automatic point was taken on the first open of the day');
  assert.equal(one.kept, false, 'the seventh point really does push the oldest one out - the loss this round names');
  assert.equal(one.rows, 6, 'the card lists the six points it holds (it listed ' + one.rows + ')');
  assert.match(one.msg, /oldest point was dropped/i,
    'the card names the point the automatic save dropped (it said: ' + JSON.stringify(one.msg) + ')');
  assert.match(one.msg, /6/, 'the sentence carries the number the card actually holds (' + JSON.stringify(one.msg) + ')');

  // Pass 2: the same automatic save with room to spare drops nothing, so it must not claim a loss.
  await seed([mk(now - 9 * 60000, 'ONLY')], { queue: [{ id: 'dQw4w9WgXcR', title: 'CURQ' }], favs: [], later: [], hist: [] });
  await p.reload({ waitUntil: 'load' });
  await boot();
  const two = await p.evaluate(() => {
    let v = []; try { v = JSON.parse(localStorage.getItem('vp-restorepoints.v1') || '[]'); } catch (e) {}
    return { n: v.length, msg: ((document.getElementById('rpMsg') || {}).textContent || '').replace(/\s+/g, ' ').trim() };
  });
  assert.equal(two.n, 2, 'both points fit, so the automatic save kept the older one too');
  assert.doesNotMatch(two.msg, /dropped/i,
    'with room on the card the automatic save claims no drop (it said: ' + JSON.stringify(two.msg) + ')');
  console.log('round 15202: the automatic restore point names the point it dropped');
});
