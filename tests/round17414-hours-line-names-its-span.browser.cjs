// Round 17414 (lane w30): the line under the hour chart says the pattern covers all your history.
//
// The card keeps day totals to the last 100 days - the since line and the best day both say "in the last 100 days" -
// while the hour profile is all-time. Without a word, the line under the chart reads as the same window as
// everything else on the card. Measured before the change: the line held one row of text (21 px); with the sentence
// it takes two (43 px) at 320 and 390 wide, and the page does not widen. The text file copies the card's lines, so
// the sentence has to reach that file too.
const assert = require('node:assert');
const harness = require('./round538-harness.cjs');
const fs = require('node:fs');

harness(async ({ p, boot }) => {
  await p.evaluate(() => {
    const key = (off) => { const d = new Date(); d.setDate(d.getDate() + off); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
    const y = key(-1), t = key(0);
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', lowFxHinted: true }));
    localStorage.setItem('vp-stats.v1', JSON.stringify({
      total: 1020, plays: 5, videos: { dQw4w9WgXcQ: { secs: 1020, plays: 5, title: 'fixture video' } },
      days: { [y]: 600, [t]: 420 }, hours: { 5: 420, 20: 600 },
      vday: { [y]: { dQw4w9WgXcQ: { secs: 600, plays: 3 } }, [t]: { dQw4w9WgXcQ: { secs: 420, plays: 2 } } },
      hday: { [y]: { 20: 600 }, [t]: { 5: 420 } }, firstDay: y,
    }));
  });
  await p.setViewportSize({ width: 390, height: 844 });
  await boot();
  await p.waitForTimeout(1600);
  await p.evaluate(() => { document.querySelectorAll('details').forEach((d) => { d.open = true; }); });
  await p.waitForTimeout(600);

  const card = await p.evaluate(() => {
    const el = document.getElementById('statsHoursSum');
    const r = el ? el.getBoundingClientRect() : null;
    return { text: el ? (el.textContent || '').trim() : '', h: r ? Math.round(r.height) : null,
      scrollW: el ? el.scrollWidth : null, clientW: el ? el.clientWidth : null,
      pageW: document.documentElement.scrollWidth, winW: innerWidth };
  });
  assert.match(card.text, /^You mostly watch in the evening\. \(59%\)/,
    'premise: the line still names the pattern: ' + JSON.stringify(card));
  assert.match(card.text, /hours cover all your history$/,
    'the line under the hour chart does not say which span the pattern covers: ' + JSON.stringify(card));
  assert.ok(card.scrollW <= card.clientW && card.pageW <= card.winW,
    'the sentence pushed the card wider than the screen: ' + JSON.stringify(card));

  const [dl] = await Promise.all([p.waitForEvent('download', { timeout: 20000 }), p.locator('#statsTxtBtn').click({ timeout: 15000 })]);
  const tmp = '/tmp/w30-hourline-' + process.pid + '.txt';
  await dl.saveAs(tmp);
  const txt = fs.readFileSync(tmp, 'utf8');
  assert.match(txt, /hours cover all your history/,
    'the saved text file copied the card before the sentence was on it: ' + txt.split('\n').filter((l) => /mostly watch/i.test(l)).join(' | '));

  console.log('GREEN hours-line-names-its-span', JSON.stringify({ text: card.text, h: card.h }));
});
