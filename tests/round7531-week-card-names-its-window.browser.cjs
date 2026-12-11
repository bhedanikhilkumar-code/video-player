const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  const dk = (d) => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  const ago = (n) => dk(new Date(Date.now() - n * 86400000));
  // A rolling seven days and the calendar week cover different days on a Friday: today and three
  // days back are in both, six days back (last weekend) is only in the rolling window, and eight
  // days back is in neither. Rolling = 600 + 600 + 600 = 1800 s (30 min); the calendar week from
  // Monday = 600 + 600 = 1200 s (20 min).
  const days = { [ago(0)]: 600, [ago(3)]: 600, [ago(6)]: 600, [ago(8)]: 9000 };
  const total = 10800;
  await p.evaluate((s) => {
    localStorage.setItem('vp-stats.v1', JSON.stringify(s));
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true, badgesSeed: true, badges: {} }));
  }, { total, plays: 4, videos: { dQw4w9WgXcQ: { secs: total, plays: 4, title: 'Test video' } }, days, hours: { 21: total } });
  await p.setViewportSize({ width: 390, height: 900 });
  await boot();
  const out = await p.evaluate(async () => {
    const seen = [];
    const proto = CanvasRenderingContext2D.prototype, of = proto.fillText;
    proto.fillText = function (txt, ...rest) { try { seen.push(String(txt)); } catch (e) {} return of.call(this, txt, ...rest); };
    const b = document.getElementById('weekCardBtn'); if (b) b.click();
    await new Promise((r) => setTimeout(r, 800));
    const week = (document.getElementById('statsWeek') || {}).textContent.replace(/\s+/g, ' ').trim();
    return { seen: seen.slice(), week };
  });

  // Round 7531: the week card printed "watched this week" over a rolling seven days while the app's
  // "This week" line, the weekly goal and the week comparison all count the calendar week from
  // Monday. On a Friday the picture added last weekend and read higher than the card beside it, under
  // the same words. The month card already names its window; the week card names its own now.
  assert.ok(out.seen.length > 3, 'the week card drew text, got ' + out.seen.length + ' lines');
  assert.equal(out.seen.filter((l) => /watched this week/.test(l)).length, 0, 'the week card no longer claims "this week", got ' + JSON.stringify(out.seen.filter((l) => /week/.test(l))));
  assert.equal(out.seen.filter((l) => /watched in the last 7 days/.test(l)).length, 1, 'the week card names its own seven days, got ' + JSON.stringify(out.seen.filter((l) => /last 7/.test(l))));
  assert.ok(out.seen.includes('30 min'), 'the picture counts the rolling seven days (30 min), got ' + JSON.stringify(out.seen.filter((l) => /min/.test(l))));
  assert.match(out.week, /This week: 20 min/, 'sanity: the app line beside it counts the calendar week (20 min), got ' + JSON.stringify(out.week));

  await p.evaluate(() => { localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'hi', langPick360: true, lowFxHinted: true, badgesSeed: true, badges: {} })); });
  await boot();
  const hi = await p.evaluate(async () => {
    const seen = [];
    const proto = CanvasRenderingContext2D.prototype, of = proto.fillText;
    proto.fillText = function (txt, ...rest) { try { seen.push(String(txt)); } catch (e) {} return of.call(this, txt, ...rest); };
    const b = document.getElementById('weekCardBtn'); if (b) b.click();
    await new Promise((r) => setTimeout(r, 800));
    return seen.slice();
  });
  const hiLine = hi.filter((l) => /\u092a\u093f\u091b\u0932\u0947 7 \u0926\u093f\u0928\u094b\u0902/.test(l));
  assert.equal(hiLine.length, 1, 'the Hindi week card says the window in Hindi, got ' + JSON.stringify(hi.filter((l) => /7/.test(l))));
});
