// Round 9939: the week card names a most-watched video from the store it counted.
//
// The shared week card parses vp-stats.v1 itself, and rounds 9934-9938 made every panel reader drop a day that has not
// happened. The card's bars cover seven days, but its "Most watched" row was chosen from the raw per-video seconds, so a
// video whose time sat on a day the card does not draw could be named as the most watched on a picture that leaves the
// device.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  const seed = (withFuture) => p.evaluate((f) => {
    const days = { '2026-12-15': 3600, '2026-12-16': 1200, '2026-12-17': 300 };
    const stats = { total: 5100, plays: 6, firstDay: '2026-12-15',
      videos: { a: { secs: 3600, plays: 3, title: 'Alpha' }, b: { secs: 1800, plays: 3, title: 'Beta' } },
      days: days, hours: { 20: 5100 } };
    if (f) {
      days['2026-12-20'] = 7200;
      stats.total = 5100 + 7200;
      stats.plays = 6 + 2;
      stats.videos.b.secs = 1800 + 7200;
      stats.videos.b.plays = 3 + 2;
      stats.vday = { '2026-12-20': { b: { secs: 7200, plays: 2 } } };
      stats.hday = { '2026-12-20': { 9: 7200 } };
    }
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-stats.v1', JSON.stringify(stats));
  }, withFuture);

  // Every string the card draws, in order, captured before the button is pressed.
  const drawCard = () => p.evaluate(async () => {
    window.__drawn9939 = [];
    const proto = CanvasRenderingContext2D.prototype;
    if (!proto.__spy9939) {
      proto.__spy9939 = true;
      const orig = proto.fillText;
      proto.fillText = function (t) { try { window.__drawn9939.push(String(t)); } catch (e) {} return orig.apply(this, arguments); };
    }
    window.__drawn9939 = [];
    const btn = document.getElementById('weekCardBtn');
    if (!btn) return { error: 'no week card button' };
    btn.click();
    await new Promise((r) => setTimeout(r, 600));
    return { drawn: window.__drawn9939.slice() };
  });

  await seed(false);
  await boot();
  await p.waitForTimeout(1200);
  const clean = await drawCard();
  assert.ok(Array.isArray(clean.drawn), 'the card drew: ' + JSON.stringify(clean));
  assert.ok(clean.drawn.some((t) => t.indexOf('Alpha') >= 0), 'the control names Alpha, the video with the most watching: ' + JSON.stringify(clean.drawn));
  assert.ok(!clean.drawn.some((t) => t.indexOf('Beta') >= 0), 'and not Beta: ' + JSON.stringify(clean.drawn));

  await seed(true);
  await boot();
  await p.waitForTimeout(1200);
  const future = await drawCard();
  assert.deepEqual(future.drawn, clean.drawn, 'the card names the same video with and without a day it does not draw: ' + JSON.stringify(future.drawn));

  assert.deepEqual(errors, []);
  console.log('PASS the week card names a most-watched video from the store it counted');
}).catch(e => { console.error(e); process.exitCode = 1; });
