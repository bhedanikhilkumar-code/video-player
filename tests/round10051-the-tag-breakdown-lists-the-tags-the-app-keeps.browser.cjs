// Round 10051: the tag breakdown lists the tags the app keeps.
//
// vp-tags.v1 has a cleaner of its own, __vpCleanTags472: an eleven-character video id, up to eight tags, each a string cut to
// twenty characters. The tag editor, the backup restore and the search all go through it, but the tag breakdown card on the
// stats panel parses the store itself. So the card can list a ninth tag, or a tag twenty-eight characters long, that the
// editor does not have - one store, two answers, on the card that says which tags took the most watching.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  const seed = () => p.evaluate(() => {
    const id = 'aaaaaaaaaaa';
    const tags = ['one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine'];
    const lib = { favs: [{ id: id, title: 'Alpha' }], later: [], hist: [], queue: [], pls: [] };
    const stats = { total: 600, plays: 3, firstDay: '2026-12-15', videos: { [id]: { secs: 600, plays: 3, title: 'Alpha' } }, days: { '2026-12-15': 600 }, hours: { 20: 600 } };
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-library.v1', JSON.stringify(lib));
    localStorage.setItem('vp-stats.v1', JSON.stringify(stats));
    localStorage.setItem('vp-tags.v1', JSON.stringify({ [id]: tags }));
  });
  await seed();
  await boot();
  await p.waitForTimeout(1500);
  const out = await p.evaluate(async () => {
    const btn = document.getElementById('statsTagBtn');
    if (!btn) return { error: 'no tag button' };
    if (btn.getAttribute('aria-expanded') !== 'true') btn.click();
    await new Promise((r) => setTimeout(r, 300));
    const list = document.getElementById('statsTagList');
    const rows = Array.prototype.map.call(list ? list.children : [], (n) => (n.textContent || '').replace(/\s+/g, ' ').trim());
    return { rows: rows };
  });
  const named = (out.rows || []).filter((t) => t.indexOf(String.fromCharCode(183)) > 0).map((t) => t.split(' \u00b7 ')[0]);
  assert.ok(named.indexOf('nine') < 0, 'the ninth tag is not one the app keeps, so the card does not list it: ' + JSON.stringify(named));
  assert.equal(named.length, 8, 'the card lists the eight tags the editor keeps: ' + JSON.stringify(named));
  assert.deepEqual(errors, []);
  console.log('PASS the tag breakdown lists the tags the app keeps');
}).catch(e => { console.error(e); process.exitCode = 1; });
