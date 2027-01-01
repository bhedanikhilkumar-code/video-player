// Round w27 (lane w27, resume): the continue card's numbers, its edge, and its way back to the start, pinned.
//
// Measured true on the tip (da442ab, 2026-12-25) before this guard was written, with four history rows of a 5:00 video
// at 1:00, 2:30, 4:00 and 4:54, plus one at 4:55:
//
//   row text          "1:00 / 5:00 - 4 min left", "2:30 / 5:00 - 2 min left", "4:00 / 5:00 - 1 min left", "4:54 / 5:00 - 6 sec left"
//   the bar           width 20%, 50%, 80%, 98% of its track - exactly t / dur
//   the 5-second edge 4:54 of 5:00 is in the card, 4:55 is not (the app treats the last five seconds as finished)
//   "Start over"      loads the video at start=0, writes t=0, and the row leaves the card at once
//   watching again    a position report at 3:20 puts that row first, reading "3:20 / 5:00 - 1 min left" and 67%
//
// This is a pinning round: every number above was true when it was written, and the guard exists so a later round cannot
// quietly change one of them. Shown able to fail: give the first row t = 60 but expect 50% and the bar assertion reports
// 20 against 50; seed 4:55 in the card and the edge assertion names it.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  const now = Date.now();
  const hist = [
    { id: 'aaaaaaaaaaa', title: 'R twenty', dur: 300, ts: now - 60e3, t: 60 },
    { id: 'bbbbbbbbbbb', title: 'R half', dur: 300, ts: now - 120e3, t: 150 },
    { id: 'ccccccccccc', title: 'R eighty', dur: 300, ts: now - 180e3, t: 240 },
    { id: 'ddddddddddd', title: 'R edge in', dur: 300, ts: now - 240e3, t: 294 },
    { id: 'eeeeeeeeeee', title: 'R edge out', dur: 300, ts: now - 300e3, t: 295 }
  ];
  await p.evaluate((hist) => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], favs: [], later: [], hist }));
  }, hist);
  await boot();
  await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 });
  await p.waitForTimeout(1200);
  await p.evaluate(() => { try { window.vpExpandSection('library'); } catch (e) {} });
  await p.waitForTimeout(700);

  const card = () => p.evaluate(() => {
    const vis = (n) => n && n.getClientRects().length > 0;
    return Array.from(document.querySelectorAll('#continueWrap .lib-item')).filter(vis).map((li) => {
      const prog = li.querySelector('.cont-prog');
      const inner = prog ? prog.querySelector('i') : null;
      const track = prog ? prog.getBoundingClientRect().width : 0;
      const fill = inner ? inner.getBoundingClientRect().width : 0;
      const meta = (li.querySelector('.cont-meta') || {}).textContent || '';
      const metaText = meta.replace(/\s+/g, ' ').trim();
      const whole = (li.textContent || '').replace(/\s+/g, ' ').trim();
      // the row's own text is the title followed by "m:ss / m:ss - ... left"; the title is what comes before that
      const name = whole.replace(/\d+:\d\d ?\/ ?\d+:\d\d.*$/, '').replace(/[·\s]+$/, '').trim();
      return { name, meta: metaText, pct: track ? Math.round(1000 * fill / track) / 10 : null };
    });
  });

  const rows = await card();
  console.log('card: ' + JSON.stringify(rows));
  assert.equal(rows.length, 4, 'four rows are in the card and the fifth (4:55 of 5:00) is not: ' + JSON.stringify(rows.map((r) => r.name)));
  assert.deepEqual(rows.map((r) => r.name), ['R twenty', 'R half', 'R eighty', 'R edge in'],
    'newest first, as the store is kept: ' + JSON.stringify(rows.map((r) => r.name)));
  assert.deepEqual(rows.map((r) => r.meta), [
    '1:00 / 5:00 · 4 min left', '2:30 / 5:00 · 2 min left', '4:00 / 5:00 · 1 min left', '4:54 / 5:00 · 6 sec left'
  ], 'every row says the time it is at and the time it has left: ' + JSON.stringify(rows.map((r) => r.meta)));
  assert.deepEqual(rows.map((r) => r.pct), [20, 50, 80, 98],
    'and the bar is t / dur of its track: ' + JSON.stringify(rows.map((r) => r.pct)));

  // The way back to the start.
  await p.click('#continueWrap .lib-item:nth-of-type(2) button.chip');
  await p.waitForTimeout(1600);
  const afterStartOver = await p.evaluate(() => {
    const f = document.querySelector('#frameBox iframe');
    const store = (() => { try { return (JSON.parse(localStorage.getItem('vp-library.v1') || '{}').hist || []).map((r) => r.id.slice(0, 3) + ':' + r.t); } catch (e) { return []; } })();
    const vis = (n) => n && n.getClientRects().length > 0;
    return { src: f ? (f.getAttribute('src') || '') : '', store,
      names: Array.from(document.querySelectorAll('#continueWrap .lib-item')).filter(vis)
        .map((li) => (li.textContent || '').replace(/\s+/g, ' ').trim().replace(/\d+:\d\d ?\/ ?\d+:\d\d.*$/, '').replace(/[·\s]+$/, '').trim()) };
  });
  assert.match(afterStartOver.src, /start=0/, 'Start over loads the video from its beginning: ' + JSON.stringify(afterStartOver.src.slice(0, 80)));
  assert.ok(afterStartOver.store.includes('bbb:0'), 'and writes the position back as 0: ' + JSON.stringify(afterStartOver.store));
  assert.deepEqual(afterStartOver.names, ['R twenty', 'R eighty', 'R edge in'],
    'and the row it restarted leaves the card: ' + JSON.stringify(afterStartOver.names));

  // Watching again: the position is saved, and after a reload the row is first and says where it was left.
  await p.evaluate(() => {
    const f = document.querySelector('#frameBox iframe');
    if (!f) throw new Error('no player iframe to report a position from');
    window.dispatchEvent(new MessageEvent('message', {
      data: { event: 'infoDelivery', info: { currentTime: 200, duration: 300, playerState: 1 } },
      origin: 'https://www.youtube-nocookie.com', source: f.contentWindow
    }));
    window.dispatchEvent(new MessageEvent('message', {
      data: { event: 'onStateChange', info: 1 }, origin: 'https://www.youtube-nocookie.com', source: f.contentWindow
    }));
  });
  await p.waitForTimeout(2000);
  const saved = await p.evaluate(() => {
    try { return (JSON.parse(localStorage.getItem('vp-library.v1') || '{}').hist || []).map((r) => r.id.slice(0, 3) + ':' + r.t); }
    catch (e) { return []; }
  });
  assert.ok(saved.includes('bbb:200'), 'the position it reached is saved: ' + JSON.stringify(saved));
  await p.reload({ waitUntil: 'domcontentloaded', timeout: 60000 });
  await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 });
  await p.waitForTimeout(1400);
  await p.evaluate(() => { try { window.vpExpandSection('library'); } catch (e) {} });
  await p.waitForTimeout(700);
  const afterWatch = await card();
  console.log('after reload: ' + JSON.stringify(afterWatch));
  assert.equal(afterWatch[0].name, 'R half', 'after a reload the row it was left on is first: ' + JSON.stringify(afterWatch.map((r) => r.name)));
  assert.equal(afterWatch[0].meta, '3:20 / 5:00 · 1 min left', 'and says where it was left: ' + JSON.stringify(afterWatch[0].meta));
  assert.equal(afterWatch[0].pct, 67, 'with the bar at 67%: ' + JSON.stringify(afterWatch[0].pct));
  console.log('w27: the continue card keeps every number it showed');
}).catch((e) => { console.error('GUARD-FAIL', (e && e.message) || e); process.exit(1); });
