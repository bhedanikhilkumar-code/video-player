/* Round 8536: the share cards named one winner when two entries held the same figure.

   On the stats card a wrong single winner misleads the person looking at their own numbers. On a
   share card it carries a false claim to someone else, who has no way to check it - so the same rule
   as 8530/8532/8534/8535, with a worse blast radius. Four places picked the first entry that beat the
   best with a strict >: the month card's "Best day", the week card's "Best day", the week card's
   "Most watched" video (whose comparison also carried an `!top` guard, which is what made it look
   single when it was not), and the month recap text's "Busiest day". All four count the tie now,
   name a single winner only when it is genuinely single, and keep a lower value out.

   Proven per site rather than once: the canvas cards are read by recording every string they draw,
   the recap by reading the text it builds, and the counter itself by a direct call. */
const assert = require('node:assert/strict');

require('./round538-harness.cjs')(async ({ p, origin }) => {
  const at = '2027-05-15T20:30:00';
  const dk = (d) => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  const ago = (n) => { const d = new Date(at); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() - n); return dk(d); };
  await p.clock.install({ time: new Date(at) });
  await p.addInitScript(() => {
    window.__drawn = [];
    const orig = CanvasRenderingContext2D.prototype.fillText;
    CanvasRenderingContext2D.prototype.fillText = function (t) { try { window.__drawn.push(String(t)); } catch (e) {} return orig.apply(this, arguments); };
  });

  const days = { [ago(0)]: 900, [ago(1)]: 900, [ago(2)]: 300 };
  const videos = { aaaaaaaaaaa: { secs: 900, plays: 3, title: 'Alpha' }, bbbbbbbbbbb: { secs: 900, plays: 3, title: 'Beta' }, ccccccccccc: { secs: 300, plays: 2, title: 'Gamma' } };
  const total = 2100;
  await p.goto(origin + '/', { waitUntil: 'domcontentloaded', timeout: 20000 });
  await p.evaluate((a) => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true, badgesSeed: true, badges: {} }));
    localStorage.setItem('vp-stats.v1', JSON.stringify({ total: a.total, plays: 8, firstDay: a.days && Object.keys(a.days).sort()[0], videos: a.videos, days: a.days, hours: { 20: a.total } }));
  }, { days, videos, total });
  await p.reload({ waitUntil: 'domcontentloaded' });
  await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 20000 });

  // The counter itself, on the two shapes the sites feed it.
  const counter = await p.evaluate((a) => ({
    days: window.__vpTieTop8536(Object.keys(a.days).map((k) => ({ secs: a.days[k] })), (x) => x.secs),
    videos: window.__vpTieTop8536(Object.keys(a.videos).map((k) => ({ secs: a.videos[k].secs })), (x) => x.secs)
  }), { days, videos });
  assert.deepEqual(counter.days, { best: 900, n: 2 }, 'the day counter did not count the tie: ' + JSON.stringify(counter.days));
  assert.deepEqual(counter.videos, { best: 900, n: 2 }, 'the video counter did not count the tie: ' + JSON.stringify(counter.videos));

  // The month card.
  await p.evaluate(() => { window.__drawn = []; const b = document.getElementById('monthCardBtn294'); if (b) b.click(); });
  await p.waitForTimeout(700);
  const month = await p.evaluate(() => window.__drawn.join(' | '));
  assert.ok(/Best days:/.test(month), 'the month card did not name the tie: ' + month);
  assert.ok(!/Best day:/.test(month), 'the month card still named one best day: ' + month);
  assert.ok(/2 days \(15 min each\)/.test(month), 'the month card should count the tie and the share: ' + month);

  // The week card, best day and most watched video.
  await p.evaluate(() => { window.__drawn = []; const b = document.getElementById('weekCardBtn'); if (b) b.click(); });
  await p.waitForTimeout(700);
  const week = await p.evaluate(() => window.__drawn.join(' | '));
  assert.ok(/Best days:/.test(week) && !/Best day:/.test(week), 'the week card still named one best day: ' + week);
  assert.ok(/Most watched: \| 2 videos \(15 min each\)/.test(week), 'the week card did not count the video tie: ' + week);

  // The month recap text.
  await p.evaluate(() => { const b = document.getElementById('mrecapBtn'); if (b) b.click(); });
  await p.waitForTimeout(400);
  const recap = await p.evaluate(() => { const t = [...document.querySelectorAll('textarea')].find(e => /This month/.test(e.value || '')); return t ? t.value.replace(/\s+/g, ' ') : ''; });
  assert.ok(/Busiest days: 2 days - 15 min each/.test(recap), 'the recap did not count the tie: ' + recap.slice(0, 200));

  console.log('SHARE ' + JSON.stringify({ counter, month: month.slice(0, 120), week: week.slice(0, 160), recap: recap.slice(0, 160) }));
  console.log('PASS 8536: the month card, the week card, its most watched video and the month recap all count a tie and keep a lower value out');
});
