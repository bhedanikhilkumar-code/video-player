// GUARD-BUDGET: 420 s
// Round 15556 (w4): the reason a card drew nothing is read from the toast, not from the whole page.
// A whole-page read carried every word on the page and every inline script with it, so this guard could pass on a
// sentence that only lives in code. It reads #vpToast - the element the app shows the reason in - and the declared
// reason still has to appear there within five seconds, so a card that stops saying why still fails.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  const dk = (d) => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  const ago = (n) => dk(new Date(Date.now() - n * 86400000));
  // Every surface here draws into a canvas, and a canvas surface that throws draws nothing while the
  // page still loads - which is how the two share cards sat dead on main after round 8552 put a helper
  // in the wrong closure. Record every string each one draws, so a card that renders is visible here
  // and a card that does not is named.
  await p.addInitScript(() => {
    window.__drawn = [];
    const orig = CanvasRenderingContext2D.prototype.fillText;
    CanvasRenderingContext2D.prototype.fillText = function (t) { try { window.__drawn.push(String(t)); } catch (e) {} return orig.apply(this, arguments); };
  });
  const days = {};
  for (let i = 0; i < 130; i++) days[ago(i)] = 900 + (i % 5) * 120;
  const videos = {
    dQw4w9WgXcQ: { secs: 7200, plays: 5, title: 'Test video one' },
    aaaaaaaaaaa: { secs: 5400, plays: 3, title: 'Test video two' },
    bbbbbbbbbbb: { secs: 3600, plays: 2, title: 'Test video three' },
  };
  await p.evaluate((a) => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true, goalMin: 15, weekGoalMin: 120, badgesSeed: true, badges: {} }));
    localStorage.setItem('vp-stats.v1', JSON.stringify({ total: a.total, plays: 10, firstDay: a.first, videos: a.videos, days: a.days, hours: { 9: 1800, 20: 7200 } }));
  }, { days, videos, total: 140000, first: ago(129) });
  await boot();

  // The surfaces, by the button a person presses. A surface whose button is gone fails by name rather
  // than being skipped, and the surfaces that legitimately draw nothing in a fresh profile are listed
  // here with the reason instead of being left out silently.
  const surfaces = [
    { id: 'weekCardBtn', name: 'My week card' },
    { id: 'monthCardBtn294', name: 'Month card' },
    // The video card is about the video you are playing, so with nothing loaded it draws nothing on
    // purpose and says so in a toast ("Load a video first, then make its card."). It is listed here
    // with that reason and the reason is asserted below, so it cannot become the place a broken card
    // hides: a card that stops drawing while that toast is gone fails.
    { id: 'vidCardBtn298', name: 'Video card', needsPlayingVideo: true, saysInstead: 'Load a video first, then make its card.' },
  ];
  const results = [];
  for (const s of surfaces) {
    const out = await p.evaluate(async (surface) => {
      const b = document.getElementById(surface.id);
      if (!b) return { missing: true };
      window.__drawn = [];
      b.click();
      await new Promise((r) => setTimeout(r, 1200));
      // Toasts are queued (round 9263): a message asked for while another is showing waits its turn, so
      // a surface whose reason is a toast is waited for rather than sampled once. The reason is still
      // required - this only stops the queue from being read as a missing message.
      if (surface.saysInstead) {
        const until = Date.now() + 5000;
        while (Date.now() < until && (((document.getElementById('vpToast') || {}).innerText) || '').indexOf(surface.saysInstead) === -1) {
          await new Promise((r) => setTimeout(r, 150));
        }
      }
      return { drew: window.__drawn.slice(0, 40), said: (((document.getElementById('vpToast') || {}).innerText) || '') };
    }, s);
    results.push({ surface: s, out });
  }

  const missing = results.filter((r) => r.out.missing).map((r) => r.surface.name + ' (' + r.surface.id + ')');
  assert.deepEqual(missing, [], 'share cards whose button is not on the page: ' + JSON.stringify(missing));
  // A surface that draws nothing is only allowed to if it says why, in words on screen. That is the
  // difference between a card waiting for something and a card that is dead.
  const blank = results.filter((r) => !r.out.missing && (!r.out.drew || r.out.drew.length === 0) && !(r.surface.saysInstead && r.out.said.indexOf(r.surface.saysInstead) !== -1)).map((r) => r.surface.name + ' (' + r.surface.id + ')');
  assert.deepEqual(blank, [], 'share cards that drew nothing when opened - each one is a dead surface, not a stale pin: ' + JSON.stringify(blank));
  const silent = results.filter((r) => r.surface.saysInstead && r.out.said.indexOf(r.surface.saysInstead) === -1).map((r) => r.surface.name + ' (' + r.surface.id + ')');
  assert.deepEqual(silent, [], 'share cards that neither drew nor said why - the declared reason no longer shows: ' + JSON.stringify(silent));
  console.log('PASS 9006: every share card drew something - ' + results.map((r) => r.surface.name + ' ' + r.out.drew.length + ' strings').join(', '));
});
