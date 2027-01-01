// Round 9041: round 9038 moved the lifetime total down the card so the week line could answer the
// question the panel is opened with. A device that has watched nothing is the case that move could
// break: every other line hides, and the only line left has to be the one that says so - in the
// reader's language, and alone rather than under three headings.
const assert = require('node:assert/strict');

require('./round538-harness.cjs')(async ({ p, origin }) => {
  await p.goto(origin + '/', { waitUntil: 'domcontentloaded', timeout: 20000 });
  const read = async (lang) => {
    await p.evaluate((l) => {
      localStorage.clear();
      localStorage.setItem('vp-tour.v1', '1');
      localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: l, langPick360: true, lowFxHinted: true, badgesSeed: true, badges: {} }));
    }, lang);
    await p.reload({ waitUntil: 'domcontentloaded' });
    await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 20000 });
    await p.evaluate(() => { const b = document.getElementById('statsBtn'); if (b) b.click(); document.querySelectorAll('details').forEach((d) => { d.open = true; }); });
    await p.waitForTimeout(600);
    return p.evaluate(() => {
      const ids = ['statsTotal', 'statsToday', 'statsYest', 'statsWeek', 'statsMonth', 'statsMonthCmp', 'statsLastMonth', 'statsPerPlay', 'statsBest', 'statsAvg', 'statsWend', 'statsSince'];
      return ids.map((id) => document.getElementById(id)).filter((e) => e && !e.hidden && e.textContent.trim())
        .map((e) => ({ id: e.id, text: e.textContent.replace(/\s+/g, ' ').trim() }));
    });
  };

  const en = await read('en');
  assert.equal(en.length, 1, 'a device that has watched nothing shows one line, got ' + JSON.stringify(en.map((l) => l.id)));
  assert.equal(en[0].id, 'statsTotal', 'and it is the line that says nothing is counted, got ' + JSON.stringify(en[0]));
  assert.match(en[0].text, /Nothing counted yet/, 'in English, got ' + JSON.stringify(en[0].text));

  const hi = await read('hi');
  assert.equal(hi.length, 1, 'Hindi shows one line too, got ' + JSON.stringify(hi.map((l) => l.id)));
  assert.match(hi[0].text, /अभी कुछ नहीं गिना गया/, 'in Hindi, got ' + JSON.stringify(hi[0].text));

  const gu = await read('gu');
  assert.equal(gu.length, 1, 'Gujarati shows one line too, got ' + JSON.stringify(gu.map((l) => l.id)));
  assert.match(gu[0].text, /હજી કંઈ ગણાયું નથી/, 'in Gujarati, got ' + JSON.stringify(gu[0].text));

  console.log('PASS 9041: an empty panel says one thing, in the reader\'s language');
});
