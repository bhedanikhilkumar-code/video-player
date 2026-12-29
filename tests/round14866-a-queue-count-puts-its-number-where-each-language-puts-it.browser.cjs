// Round 14866 (w5): the queue's count put the number in English order.
const assert = require('node:assert/strict');
require('./round445-harness.cjs')(async ({ p, errors }) => {
  const boot = async (lang) => {
    await p.evaluate((l) => {
      localStorage.clear(); localStorage.setItem('vp-tour.v1', '1'); localStorage.setItem('vp-tips.v1', '1');
      localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: l, lowFxHinted: true, dsHinted: true, battHinted: true, langPick360: true }));
      localStorage.setItem('vp-library.v1', JSON.stringify({ queue: Array.from({ length: 50 }, (_, i) => ({ id: ('Q' + i + 'xxxxxxxxxx').slice(0, 11), title: 'Q' + i })), favs: [], later: [], hist: [], pls: [] }));
    }, lang);
    await p.reload({ waitUntil: 'domcontentloaded' });
    await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 60000 });
    await p.waitForTimeout(1600);
    return p.evaluate(() => (document.getElementById('queueTime') || {}).textContent.trim());
  };
  const en = await boot('en');
  assert.ok(/^50 videos in queue/.test(en), 'English says 50 videos in queue (' + JSON.stringify(en) + ')');
  const hi = await boot('hi');
  assert.ok(/^कतार में 50 वीडियो/.test(hi), 'Hindi puts the number after the words: कतार में 50 वीडियो (' + JSON.stringify(hi) + ')');
  assert.ok(!/^50 /.test(hi), 'and does not start with the bare number (' + JSON.stringify(hi) + ')');
  const gu = await boot('gu');
  assert.ok(/^કતારમાં 50 વીડિયો/.test(gu), 'Gujarati too: કતારમાં 50 વીડિયો (' + JSON.stringify(gu) + ')');
  assert.ok(!/^50 /.test(gu), 'and does not start with the bare number (' + JSON.stringify(gu) + ')');
  assert.deepEqual(errors, []);
  console.log('PASS the queue count puts its number where each language puts it');
});
