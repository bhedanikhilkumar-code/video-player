const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  const dk = (d) => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  const today = dk(new Date());
  const run = async (secs) => {
    await p.evaluate((s) => {
      localStorage.setItem('vp-stats.v1', JSON.stringify({ total: s.secs, plays: 1, firstDay: s.today, videos: { aaa: { secs: s.secs, plays: 1, title: 'A' } }, days: { [s.today]: s.secs }, hours: { 21: s.secs } }));
      localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true, badgesSeed: true, badges: {}, goalMin: 15 }));
    }, { secs, today });
    await p.setViewportSize({ width: 390, height: 1200 });
    await boot();
    await p.evaluate(() => { const b = document.getElementById('statsBtn'); if (b) b.click(); document.querySelectorAll('details').forEach((d) => { d.open = true; }); });
    await p.waitForTimeout(350);
    return p.evaluate(() => ({
      card: (document.getElementById('goalStatus') || {}).textContent.replace(/\s+/g, ' ').trim(),
      strip: (document.getElementById('todayStripTx') || {}).textContent.replace(/\s+/g, ' ').trim(),
    }));
  };

  // Round 7527: the strip under the player repeats the card's daily goal line (round 7518) but capped
  // the watched time at the goal, so a day of 30 min against a 15 min goal read "Today: 15 min / 15
  // min" on the strip and "30 min / 15 min" on the card. That is the capped figure round 3420 took off
  // the card. The strip shows the time actually watched now.
  const over = await run(1800);
  console.log('1800 s: card "' + over.card + '" | strip "' + over.strip + '"');
  // The card and the strip both label this line "Today's goal" (index.html:24545 and :31736); this
  // test said "Today:", which no goal line has said since it took its own label.
  assert.match(over.card, /Today's goal: 30 min \/ 15 min/, 'sanity: the card shows the time watched, got ' + JSON.stringify(over.card));
  assert.match(over.strip, /Today's goal: 30 min \/ 15 min/, 'the strip says the same as the card, got ' + JSON.stringify(over.strip));
  assert.match(over.strip, /\(100%\)/, 'and the percentage still stops at 100%, got ' + JSON.stringify(over.strip));

  // 950 s floors to 15 min against a 15 min goal (round 9043), so the line reads 15 min of 15 and says
  // reached; it used to print 16 min, which is what rounding gave.
  const aBitOver = await run(950);
  console.log('950 s strip: "' + aBitOver.strip + '"');
  assert.match(aBitOver.strip, /Today's goal: 15 min \/ 15 min/, 'got ' + JSON.stringify(aBitOver.strip));

  // At and under the goal nothing changes.
  const exact = await run(900);
  console.log('900 s strip: "' + exact.strip + '"');
  assert.match(exact.strip, /Today's goal: 15 min \/ 15 min \(100%\)/, 'got ' + JSON.stringify(exact.strip));
  const under = await run(600);
  console.log('600 s strip: "' + under.strip + '"');
  // 600 s of a 900 s goal is 66.7%, and the share floors (round 8528), so the line reads 66%.
  assert.match(under.strip, /Today's goal: 10 min \/ 15 min \(66%\)/, 'got ' + JSON.stringify(under.strip));
  assert.doesNotMatch(under.strip, /Goal reached!/, 'got ' + JSON.stringify(under.strip));
});
