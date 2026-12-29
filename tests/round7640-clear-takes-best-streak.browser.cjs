const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  // Twelve days in a row at the 15 minute goal, ending today (2027-05-15).
  const days = {};
  for (let i = 0; i < 12; i++) {
    const d = new Date(2027, 4, 15 - i);
    days[d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0')] = 1000;
  }
  const seed = () => p.evaluate((days) => {
    localStorage.setItem('vp-stats.v1', JSON.stringify({ total: 12000, plays: 12, firstDay: '2027-05-04', videos: { aaaaaaaaaaa: { secs: 12000, plays: 12, title: 'A' } }, days, hours: { 20: 12000 } }));
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true, badgesSeed: true, badges: {}, goalMin: 15, bestStreak: {} }));
  }, days);
  const open = async () => {
    await boot();
    return p.evaluate(async () => {
      const b = document.getElementById('statsBtn'); if (b) b.click();
      document.querySelectorAll('details').forEach((d) => { d.open = true; });
      await new Promise((r) => setTimeout(r, 400));
      const e = document.getElementById('goalStatus');
      return e ? e.textContent.replace(/\s+/g, ' ').trim() : '(missing)';
    });
  };
  const afterClear = () => p.evaluate(async () => {
    document.getElementById('statsClear').click();
    await new Promise((r) => setTimeout(r, 300));
    const e = document.getElementById('goalStatus');
    return e ? e.textContent.replace(/\s+/g, ' ').trim() : '(missing)';
  });
  const afterUndo = () => p.evaluate(async () => {
    const u = document.querySelector('#toast .vp-undo, .vp-undo');
    if (u) u.click();
    await new Promise((r) => setTimeout(r, 300));
    const e = document.getElementById('goalStatus');
    return e ? e.textContent.replace(/\s+/g, ' ').trim() : '(missing)';
  });

  await p.clock.install({ time: new Date('2027-05-15T12:00:00') });
  await p.setViewportSize({ width: 390, height: 1200 });
  await seed();

  const before = await open();
  console.log('goal line before Clear: "' + before + '"');
  assert.match(before, /Best: 12 days/, 'the streak record shows on the goal line, got ' + JSON.stringify(before));

  // Round 7640: Clear wipes the stats the record was earned from, but the record lives in prefs,
  // so a cleared panel still read "Best: 12 days" beside "No watching" with no way to reset it.
  const cleared = await afterClear();
  console.log('goal line after Clear: "' + cleared + '"');
  assert.match(cleared, /No watching/, 'the cleared panel says there is no watching, got ' + JSON.stringify(cleared));
  assert.ok(!/Best:/.test(cleared), 'the cleared panel carries no best-streak record, got ' + JSON.stringify(cleared));

  const undone = await afterUndo();
  console.log('goal line after Undo: "' + undone + '"');
  assert.match(undone, /Best: 12 days/, 'Undo puts the record back, got ' + JSON.stringify(undone));
});
