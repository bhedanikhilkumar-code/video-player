/* Round 8545: a pasted copy is plain text, like the saved file.

   The card builds several lines with non-breaking spaces so a figure stays with its words at phone
   width - the weekend line ("12 min/day") and, since 8544, the daily average's date. Round 8512 turned
   those into ordinary spaces in the saved text file, but the copy chip built its text straight from the
   same card lines, so a paste in a chat carried invisible characters where the screen shows a space and
   a search for "12 min/day" in the pasted text found nothing. */
const assert = require('node:assert/strict');

require('./round538-harness.cjs')(async ({ p, boot }) => {
  await p.clock.install({ time: new Date('2027-05-15T20:30:00') });
  await p.setViewportSize({ width: 390, height: 1200 });
  await p.evaluate(() => {
    const key = (d) => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
    const days = {};
    for (let i = 0; i < 120; i++) { const d = new Date('2027-05-15T20:30:00'); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() - i); days[key(d)] = (d.getDay() === 0 || d.getDay() === 6) ? 1800 : 600; }
    const keys = Object.keys(days).sort();
    localStorage.clear(); localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true, badgesSeed: true, badges: {} }));
    localStorage.setItem('vp-stats.v1', JSON.stringify({ total: 120000, plays: 40, firstDay: keys[0], videos: { aaaaaaaaaaa: { secs: 120000, plays: 40, title: 'Alpha' } }, days, hours: { 20: 120000 } }));
  });
  await boot();
  const out = await p.evaluate(async () => {
    // Capture what the chip hands the clipboard instead of relying on a real one.
    Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText: (t) => { window.__vpCap8545 = t; return Promise.resolve(); } } });
    const b = document.getElementById('statsBtn'); if (b) b.click();
    document.querySelectorAll('details').forEach((d) => { d.open = true; });
    await new Promise((r) => setTimeout(r, 400));
    const card = ['statsWend', 'statsAvg'].map((id) => { const e = document.getElementById(id); return e && !e.hidden ? e.textContent : ''; });
    const chip = document.getElementById('statsCopyBtn'); if (chip) chip.click();
    await new Promise((r) => setTimeout(r, 600));
    return { card, cap: window.__vpCap8545 || '' };
  });

  // The card itself keeps its non-breaking spaces - that is what holds a figure to its words at 320.
  assert.ok(out.card.join(' ').includes('\u00a0'), 'the card stopped using non-breaking spaces, so this test proves nothing: ' + JSON.stringify(out.card));
  assert.ok(out.cap.length > 20, 'the copy chip handed nothing to the clipboard: ' + JSON.stringify(out.cap));
  assert.ok(out.cap.indexOf('\u00a0') === -1, 'the copied text carries non-breaking spaces: ' + JSON.stringify(out.cap.split('\n').filter((l) => l.indexOf('\u00a0') !== -1)));
  assert.ok(/min\/day \(\d+ days\)/.test(out.cap), 'the weekend line is not searchable as plain text in the copy: ' + JSON.stringify(out.cap.split('\n').filter((l) => l.indexOf('min/day') !== -1)));
  assert.match(out.cap, /120 days since Jan 16, 2027/, 'the daily average line is not in the copy as plain text');
  console.log('CAP ' + JSON.stringify(out.cap.split('\n').slice(1, 4)));
  console.log('PASS 8545: the copied stats are plain text, with the card\'s own words intact');
});
