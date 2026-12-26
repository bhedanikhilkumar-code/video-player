/* Round 8540: does the copy chip copy the card, and does it tell the truth when the copy is refused?

   The chip copies the card's own lines through __vpStatsLineOrder3458, so it should inherit every
   window note the card prints rather than recomputing anything - and that is exactly the kind of claim
   that stops being true the first time someone changes the card and not the strip, so it is asserted
   here rather than reasoned about. The second half is the one worth having: a clipboard write is a
   silent-failure surface, and an app that says "Copied" when nothing was written is the same defect as
   a nudge that looked saved on a full device.

   Half one grants the clipboard permission, clicks the chip and reads the clipboard back, comparing
   every line to the card's visible lines including the window notes. Half two refuses both paths - the
   async write rejects and the legacy execCommand returns false - and requires the failure sentence,
   never "Stats copied". */
const assert = require('node:assert/strict');

require('./round538-harness.cjs')(async ({ p, origin, c }) => {
  const at = '2027-05-15T20:30:00';
  const dk = (d) => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  const ago = (n) => { const d = new Date(at); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() - n); return dk(d); };
  await p.clock.install({ time: new Date(at) });

  // A history older than the kept window, so the card prints its "in the last 100 days" notes.
  const days = {};
  for (let i = 0; i < 100; i += 3) days[ago(i)] = 600;
  for (let i = 102; i < 120; i += 3) days[ago(i)] = 3600;
  const total = Object.keys(days).reduce((a, k) => a + days[k], 0);

  await p.goto(origin + '/', { waitUntil: 'domcontentloaded', timeout: 20000 });
  await p.evaluate((a) => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true, goalMin: 15, weekGoalMin: 180, badgesSeed: true, badges: {} }));
    localStorage.setItem('vp-stats.v1', JSON.stringify({ total: a.total, plays: 24, firstDay: a.first, videos: { aaaaaaaaaaa: { secs: a.total, plays: 24, title: 'Alpha' } }, days: a.days, hours: { 20: a.total } }));
  }, { days, total, first: ago(119) });
  await p.reload({ waitUntil: 'domcontentloaded' });
  await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 20000 });
  await p.evaluate(() => { const b = document.getElementById('statsBtn'); if (b) b.click(); document.querySelectorAll('details').forEach(d => { d.open = true; }); });
  await p.waitForTimeout(700);

  // The expected order is the card's own visual order, read from the rendered positions rather than
  // from the list the app itself uses - otherwise the test would be asking the app to agree with itself.
  const cardLines = () => p.evaluate(() => {
    const ids = ["statsTotal", "statsToday", "statsYest", "statsWeek", "statsMonth", "statsMonthCmp", "statsLastMonth", "statsPerPlay", "statsBest", "statsAvg", "statsWend", "statsSince", "statsHoursSum", "statsPeakHour", "statsInsight", "statsTopChan", "goalStatus", "wgoalStatus"];
    return ids.map((id) => document.getElementById(id))
      .filter((e) => e && !e.hidden && e.textContent.trim())
      .map((e) => { const r = e.getBoundingClientRect(); return { t: e.textContent.trim(), top: Math.round(r.top + window.scrollY), left: Math.round(r.left) }; })
      .sort((a, b) => a.top - b.top || a.left - b.left)
      .map((x) => x.t);
  });
  const lines = await cardLines();
  assert.ok(lines.some((l) => /in the last 100 days/.test(l)), 'the seeded card should carry a window note: ' + JSON.stringify(lines.slice(0, 3)));

  // Half one: the copy matches the card.
  await c.grantPermissions(['clipboard-read', 'clipboard-write'], { origin });
  await p.evaluate(() => { window.__toasts = []; });
  await p.evaluate(() => { const b = document.getElementById('statsCopyBtn'); if (b) b.click(); });
  await p.waitForTimeout(900);
  const copied = await p.evaluate(() => navigator.clipboard.readText());
  const body = copied.split('\n').slice(1);
  // Round 8540 compared the card's text to the pasted text character for character. Round 8512 made the
  // saved file plain text and round 8545 did the same for the paste: the card shows its separators with
  // non-breaking spaces, and a paste carries ordinary ones, which is the point of those two rounds - a
  // search in a chat for "10 min/day" has to find the pasted line. The comparison is on the words, with
  // the card's non-breaking spaces read as the ordinary ones the paste carries.
  const plain = (x) => String(x == null ? '' : x).replace(/\u00a0/g, ' ');
  const mismatch = lines.map((l, i) => ({ i, card: l, copied: body[i] })).filter((x) => plain(x.card) !== plain(x.copied));
  assert.equal(mismatch.length, 0, 'the copied text does not match the card at ' + mismatch.length + ' line(s):\n' + JSON.stringify(mismatch.slice(0, 4), null, 1) + '\ncounts ' + lines.length + ' vs ' + body.length);
  const toastOk = await p.evaluate(() => { const t = document.getElementById('vpToast'); return t ? t.textContent.trim() : '(none)'; });
  assert.ok(/stats copied/i.test(toastOk), 'a successful copy should say so: ' + toastOk);

  // Half two: both paths refused, and the app must not claim it copied.
  // Clear the success note from half one first, or the observer records it as if the refused copy
  // had said it.
  // The success note is still in the element when it has faded (opacity 0), so its text is cleared
  // rather than trusted to disappear - otherwise the observer records it as the refused copy's answer.
  await p.evaluate(() => { const t = document.getElementById('vpToast'); if (t) { t.click(); t.textContent = ''; } });
  await p.waitForTimeout(400);
  await p.evaluate(() => {
    window.__toasts = [];
    try { Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText: () => Promise.reject(new Error('denied')) } }); } catch (e) {}
    document.execCommand = () => false;
    const seen = [];
    const obs = new MutationObserver(() => {
      const el = document.getElementById('vpToast');
      const t = el ? el.textContent.trim() : '';
      if (t && seen[seen.length - 1] !== t) seen.push(t);
      window.__toasts = seen;
    });
    obs.observe(document.body, { childList: true, subtree: true, characterData: true });
  });
  await p.evaluate(() => { const b = document.getElementById('statsCopyBtn'); if (b) b.click(); });
  await p.waitForTimeout(2000);
  const refused = await p.evaluate(() => window.__toasts || []);
  const saidCopied = refused.some((t) => /Stats copied/.test(t));
  const saidFailed = refused.some((t) => /Could not copy/.test(t));
  assert.ok(!saidCopied, 'the app claimed it copied while both write paths were refused: ' + JSON.stringify(refused));
  assert.ok(saidFailed, 'the app said nothing true about the refused copy: ' + JSON.stringify(refused));

  console.log('COPY ' + JSON.stringify({ lines: lines.length, refused }));
  console.log('PASS 8540: the copy chip copies the card line for line, and a refused copy says so instead of claiming success');
});
