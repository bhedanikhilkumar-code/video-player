// Round 14805 (w11): the empty-filter sentence names the tag filter too.
//
// Typing "tag:" (or "tag: exam") answers "A filter needs a word after the colon - try channel:name." - a person typing the
// tag filter is told to try a different one, while the app's own filter list names both channel:name and tag:name. The
// sentence names both, so it is true whichever filter the person was typing.
const assert = require('node:assert');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  await boot();
  const favs = [{ id: 'vid99600001', title: 'Alpha', at: Date.now() }];
  await p.evaluate((F) => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], favs: F, later: [], hist: [] }));
    localStorage.setItem('vp-tags.v1', JSON.stringify({ vid99600001: ['exam'] }));
  }, favs);
  await p.reload({ waitUntil: 'load' });
  await p.waitForTimeout(1400);
  for (const q of ['tag:', 'tag: exam']) {
    await p.fill('#libSearch', q);
    await p.waitForTimeout(450);
    const said = await p.evaluate(() => (document.getElementById('libSearchMsg') || {}).textContent || '');
    assert.ok(/word after the colon/.test(said), q + ': the sentence explains the colon, got: ' + JSON.stringify(said));
    assert.ok(/tag:name/.test(said), q + ': the sentence names the tag filter, got: ' + JSON.stringify(said));
    assert.ok(/channel:name/.test(said), q + ': the sentence still names the channel filter, got: ' + JSON.stringify(said));
  }
  console.log('PASS round 14805: the empty-filter sentence names the tag filter');
});
