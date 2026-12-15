const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  await p.clock.install({ time: new Date('2027-05-16T20:30:00Z') });
  await p.setViewportSize({ width: 390, height: 1400 });
  const seed = (lang) => p.evaluate((lang) => {
    const dk = (d) => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
    localStorage.setItem('vp-stats.v1', JSON.stringify({ total: 4000, plays: 12, firstDay: '2027-05-01', videos: { aaaaaaaaaaa: { secs: 4000, plays: 12, title: 'A' } }, days: { [dk(new Date())]: 4000 }, hours: { 20: 4000 } }));
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang, langPick360: true, lowFxHinted: true, badgesSeed: true, badges: {}, goalMin: 15 }));
  }, lang);
  const openPanel = () => p.evaluate(async () => {
    const b = document.getElementById('statsBtn'); if (b) b.click();
    document.querySelectorAll('details').forEach((d) => { d.open = true; });
    await new Promise((r) => setTimeout(r, 450));
    const e = document.getElementById('badgesRule');
    return e ? { hidden: e.hidden, text: e.textContent } : null;
  });
  const tap = (label, idx) => p.evaluate(async (s) => {
    const chips = Array.from(document.querySelectorAll('#badges .badge-chip'));
    const chip = (s.label ? chips.find((c) => c.textContent.indexOf(s.label) >= 0) : null) || chips[s.idx];
    if (!chip) return '(no chip ' + s.label + ')';
    chip.click();
    await new Promise((r) => setTimeout(r, 150));
    const e = document.getElementById('badgesRule');
    return e ? (e.hidden ? '(hidden) ' : '') + e.textContent : '(missing)';
  }, { label, idx });

  await seed('en');
  await boot();
  const before = await openPanel();
  // Round 7650: the rule that earns a badge was only in a toast that faded. One line under the row
  // states it, in the words of the badge's own threshold, and stays there.
  console.log('badge rule line before any tap: ' + JSON.stringify(before));
  assert.ok(before && before.hidden === true, 'the rule line waits for a tap, got ' + JSON.stringify(before));
  const tenPlays = await tap('10 plays');
  console.log('rule line for 10 plays: "' + tenPlays + '"');
  assert.equal(tenPlays, '10 plays \u00b7 Earned at your tenth play', 'a locked badge states its threshold');
  const oneHour = await tap('One hour');
  console.log('rule line for One hour: "' + oneHour + '"');
  assert.equal(oneHour, 'One hour \u00b7 Earned at 1 hour watched in total', 'an earned badge states the same rule');
  const marathon = await tap('Marathon day');
  console.log('rule line for Marathon day: "' + marathon + '"');
  assert.equal(marathon, 'Marathon day \u00b7 Earned at 3 hours watched on one day');
  const chipTitle = await p.evaluate(() => {
    const c = Array.from(document.querySelectorAll('#badges .badge-chip')).find((x) => x.textContent.indexOf('Early bird') >= 0);
    return { title: c.title, aria: c.getAttribute('aria-label') };
  });
  console.log('Early bird chip: title "' + chipTitle.title + '" | aria "' + chipTitle.aria + '"');
  assert.match(chipTitle.title, /Earned at one second watched between 5 and 9 in the morning/, 'the chip carries the rule on its tooltip, got ' + JSON.stringify(chipTitle));
  assert.match(chipTitle.aria, /^Early bird - locked: Earned at one second watched between 5 and 9 in the morning$/, 'a locked chip still says how to earn it, got ' + JSON.stringify(chipTitle));

  await seed('hi');
  await boot();
  await openPanel();
  const hiLine = await tap(null, 1);
  console.log('hi rule line: "' + hiLine + '"');
  assert.match(hiLine, /प्ले पर मिलता है/, 'the rule is translated, got ' + JSON.stringify(hiLine));
  assert.match(hiLine, /प्ले पर मिलता है/, 'the rule is translated, got ' + JSON.stringify(hiLine));
});
