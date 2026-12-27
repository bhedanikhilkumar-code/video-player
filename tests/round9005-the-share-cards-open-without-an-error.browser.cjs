const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  const dk = (d) => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  const ago = (n) => dk(new Date(Date.now() - n * 86400000));
  // A history older than the days the device keeps, with a run of watched days that ends on the kept
  // window's edge - the state the "at least" hedge exists for (8552), and so the state in which both
  // share cards call the hedge helper.
  const days = {};
  for (let i = 0; i < 130; i++) days[ago(i)] = 900;
  const videos = { dQw4w9WgXcQ: { secs: 900, plays: 4, title: 'A' }, aaaaaaaaaaa: { secs: 900, plays: 4, title: 'B' } };
  // The canvas cards are read by recording every string they draw (the same hook round 8536 uses):
  // a card that throws draws nothing, and a card that draws has its text here.
  await p.addInitScript(() => {
    window.__drawn = [];
    const orig = CanvasRenderingContext2D.prototype.fillText;
    CanvasRenderingContext2D.prototype.fillText = function (t) { try { window.__drawn.push(String(t)); } catch (e) {} return orig.apply(this, arguments); };
  });
  await p.evaluate((a) => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true, badgesSeed: true, badges: {} }));
    localStorage.setItem('vp-stats.v1', JSON.stringify({ total: a.total, plays: 8, firstDay: a.first, videos: a.videos, days: a.days, hours: { 20: a.total } }));
  }, { days, videos, total: 117000, first: ago(129) });
  await boot();

  // Round 9005: the hedge helper 8552 added was declared inside the goal block's closure and called
  // from the two share cards' closures, so opening either card threw "anyStreakCapped8552 is not
  // defined" and the card drew nothing at all. The harness reports a page error as a failure, so the
  // assertion here is simply that the cards draw: a card that throws draws no text.
  const week = await p.evaluate(async () => {
    window.__drawn = [];
    const b = document.getElementById('weekCardBtn'); if (b) b.click();
    await new Promise((r) => setTimeout(r, 1200));
    return window.__drawn.join(' | ');
  });
  assert.ok(week && week.length > 0, 'the week card drew nothing, got ' + JSON.stringify(week));
  assert.ok(/at least/.test(week) || /streak/i.test(week), 'the week card should name its run, got ' + week);

  const month = await p.evaluate(async () => {
    window.__drawn = [];
    const b = document.getElementById('monthCardBtn294'); if (b) b.click();
    await new Promise((r) => setTimeout(r, 1200));
    return window.__drawn.join(' | ');
  });
  assert.ok(month && month.length > 0, 'the month card drew nothing, got ' + JSON.stringify(month));
  console.log('PASS 9005: both share cards draw with a streak that ends on the kept edge, and neither throws');
});
