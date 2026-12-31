// Round 9618: the subject is unchanged - the goal line says "No watching" on a brand-new install where it
// used to say "0 sec", and keeps the real time once there is watching - and the line's label moved in round
// 9001, which named its own question ("Today's goal") and restated its own test but not this one. The two
// assertions had been red on main since then on the prefix alone.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  const dk = (d) => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  const now = new Date();
  const empty = {};                                        // nothing watched at all
  const older = {}; older[dk(new Date(now.getTime() - 3 * 86400000))] = 900;  // watched before, not today
  const run = async (lang, days, total) => {
    await p.evaluate((s) => {
      localStorage.setItem('vp-stats.v1', JSON.stringify({ total: s.total, plays: s.total ? 2 : 0, firstDay: s.first, videos: s.total ? { aaaaaaaaaaa: { secs: s.total, plays: 2, title: 'A' } } : {}, days: s.days, hours: s.total ? { 21: s.total } : {} }));
      localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: s.lang, langPick360: true, lowFxHinted: true, goalMin: 15, weekGoalMin: 300 }));
    }, { days, lang, first: dk(new Date(now.getTime() - 10 * 86400000)), total });
    await p.setViewportSize({ width: 360, height: 900 });
    await boot();
    await p.evaluate(() => { const b = document.getElementById('statsBtn'); if (b) b.click(); document.querySelectorAll('details').forEach((d) => { d.open = true; }); });
    await p.waitForTimeout(350);
    return p.evaluate(() => ({
      goal: document.getElementById('goalStatus').textContent.trim(),
      wgoal: document.getElementById('wgoalStatus').textContent.trim(),
      today: document.getElementById('statsToday').textContent.trim()
    }));
  };
  const en = await run('en', older, 900);
  console.log('goal lines en (watched 3 days ago, none today): today "' + en.today + '" | goal "' + en.goal + '" | week "' + en.wgoal + '"');
  assert.match(en.today, /No watching/, 'the Today line says no watching, got "' + en.today + '"');
  assert.doesNotMatch(en.goal, /0 sec/, 'the daily goal line does not say 0 sec, got "' + en.goal + '"');
  assert.match(en.goal, /No watching \/ 15 min \(0%\)/, 'it says no watching against the goal, got "' + en.goal + '"');
  const hi = await run('hi', empty, 0);
  console.log('goal line hi (nothing watched): "' + hi.goal + '"');
  assert.doesNotMatch(hi.goal, /0 \u0938\u0947\u0915\u0902\u0921/, 'Hindi does not say 0 seconds, got "' + hi.goal + '"');
  assert.match(hi.goal, /\u0915\u0941\u091b \u0928\u0939\u0940\u0902 \u0926\u0947\u0916\u093e/, 'Hindi uses the same words as its Today line, got "' + hi.goal + '"');
  const gu = await run('gu', empty, 0);
  console.log('goal line gu (nothing watched): "' + gu.goal + '"');
  assert.doesNotMatch(gu.goal, /0 \u0ab8\u0ac7\u0a95\u0a82\u0aa1/, 'Gujarati does not say 0 seconds, got "' + gu.goal + '"');
  const emptyEn = await run('en', empty, 0);
  console.log('goal lines en (brand-new install): goal "' + emptyEn.goal + '" | week "' + emptyEn.wgoal + '"');
  assert.match(emptyEn.goal, /^Today's goal: No watching \/ 15 min \(0%\)/, 'a brand-new install says the same on the goal line, got "' + emptyEn.goal + '"');
  assert.doesNotMatch(emptyEn.wgoal, /0 sec/, 'the weekly goal line does not say 0 sec, got "' + emptyEn.wgoal + '"');
  assert.match(emptyEn.wgoal, /No watching \/ 5 hr \(0%\)/, 'it says no watching against the weekly goal, got "' + emptyEn.wgoal + '"');
  const watched = await run('en', { [dk(now)]: 1200 }, 1200);
  console.log('goal line en (20 min today): "' + watched.goal + '"');
  assert.match(watched.goal, /^Today's goal: 20 min \/ 15 min \(100%\)/, 'a day with watching keeps its time, got "' + watched.goal + '"');
  assert.doesNotMatch(watched.goal, /No watching/, 'and does not say no watching');
});
