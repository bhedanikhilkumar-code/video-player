// Round 9455 (w2): the Reset to default dialog says the stats are kept, and a badge is a record of what a
// person did - but the badge row re-checks every badge against the stats on each boot and the flag that
// stops that re-check (badgesSeed) is a pref like any other. A reset wiped both, so the re-check ran and
// any badge whose moment had passed was gone: a five-day streak that ended last week lost its "3-day
// streak" badge, 5 of 13 earned became 4, while the days that earned it sat untouched in the stats the
// dialog promises to keep. bestStreak - the high-water mark behind "Best: N days" - went the same way,
// and it can only be re-learned while the current streak still stands. Both now ride the reset.
const assert = require('node:assert/strict');

const KEY = 'vp-stats.v1';

require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await boot();
  await p.evaluate((statsKey) => {
    const dayKey = (n) => { const d = new Date(); d.setDate(d.getDate() - n); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
    const st = { plays: 20, total: 5000, videos: {}, days: {}, hours: { 6: 300 } };
    // A five-day streak that ended four days ago: the days are in the stats, the current streak is 0.
    for (let i = 4; i <= 8; i++) st.days[dayKey(i)] = 900;
    localStorage.setItem(statsKey, JSON.stringify(st));
    const k = 'vp-prefs.v1';
    const v = JSON.parse(localStorage.getItem(k) || '{}');
    v.lang = 'en'; v.langPick360 = true;
    v.badges = { first: true, ten: true, streak3: true, hour1: true }; v.badgesSeed = true;
    v.bestStreak = { 15: 5 }; v.goalMin = 15;
    localStorage.setItem(k, JSON.stringify(v));
  }, KEY);
  await p.reload({ waitUntil: 'domcontentloaded' });
  await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 });

  const before = await p.evaluate(() => [...document.querySelectorAll('#badges .badge-chip.on')].map((c) => c.textContent.trim()));
  assert.ok(before.some((t) => /streak/.test(t)), 'the earned streak badge is on the row before the reset (' + JSON.stringify(before) + ')');

  await p.evaluate(() => { const b = document.getElementById('resetAllBtn'); b.scrollIntoView(); b.click(); });
  await p.waitForTimeout(600);
  await p.evaluate(() => {
    const bg = document.getElementById('vpAskBg');
    const btns = bg ? bg.querySelectorAll('button') : [];
    if (btns.length) btns[btns.length - 1].click();
  });
  await p.waitForTimeout(1500);
  await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 60000 });
  await p.waitForTimeout(900);

  const after = await p.evaluate(() => {
    const s = JSON.parse(localStorage.getItem('vp-prefs.v1') || '{}');
    return {
      chips: [...document.querySelectorAll('#badges .badge-chip.on')].map((c) => c.textContent.trim()),
      lab: (document.getElementById('badgesLab') || {}).textContent || '',
      badges: s.badges, seed: s.badgesSeed, best: s.bestStreak, goalMin: s.goalMin,
    };
  });
  // The badge row adds a badge it can still prove the moment it sees it (Early bird, from the hours in the
  // stats), so the check is that every seeded badge is still there - the streak one is the one at risk.
  ['first', 'ten', 'streak3', 'hour1'].forEach((id) => {
    assert.equal(after.badges && after.badges[id], true, 'the ' + id + ' badge survives the reset (' + JSON.stringify(after.badges) + ')');
  });
  assert.equal(after.seed, true, 'and so does the flag that stops the badge row re-checking them');
  assert.deepEqual(after.best, { 15: 5 }, 'the best goal streak survives');
  assert.ok(after.chips.some((t) => /streak/.test(t)), 'the streak badge is still on the row after the reset (' + JSON.stringify(after.chips) + ')');
  assert.match(after.lab, /4 of 13|5 of 13/, 'the row still counts the badges it shows (' + after.lab + ')');
  // ...while the goal itself is a setting and is back to off.
  assert.notEqual(after.goalMin, 15, 'the goal setting is cleared as before');

  assert.deepEqual(errors, []);
  console.log('PASS Reset to default keeps the badges a person earned and their best streak, and still clears the goal setting');
}).catch((e) => { console.error(e); process.exitCode = 1; });
