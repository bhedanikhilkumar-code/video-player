// "Queue picked" in Favourites, Watch later and Recently watched all stopped at the 50-video queue cap and still
// said "Added to the queue (2)", with no word that the other picked videos never landed.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  async function caseFor(prefix, listKey, prefsFlag, allId, queueId) {
    await p.evaluate(({ prefix, listKey, prefsFlag }) => {
      const q = [];
      for (let i = 1; i <= 48; i++) q.push({ id: 'qcap' + String(i).padStart(7, '0'), title: 'Queued ' + i });
      const rows = [];
      for (let i = 1; i <= 3; i++) rows.push({ id: prefix + String(i).padStart(8, '0'), title: 'Picked ' + i });
      const lib = { qcur: null, queue: q, hist: [], favs: [], later: [] };
      lib[listKey] = rows;
      localStorage.setItem('vp-library.v1', JSON.stringify(lib));
      const prefs = { lang: 'en', langPick360: true, lowFxHinted: true };
      prefs[prefsFlag] = true;
      localStorage.setItem('vp-prefs.v1', JSON.stringify(prefs));
    }, { prefix, listKey, prefsFlag });
    await boot();
    return p.evaluate(async ({ allId, queueId }) => {
      const all = document.getElementById(allId), qb = document.getElementById(queueId);
      if (!all || !qb) return { why: 'missing ' + allId + ' / ' + queueId };
      all.click();
      await new Promise(r => setTimeout(r, 200));
      qb.click();
      await new Promise(r => setTimeout(r, 500));
      const lib = JSON.parse(localStorage.getItem('vp-library.v1') || '{}');
      return { toast: (document.getElementById('vpToast') || {}).textContent || '', queue: (lib.queue || []).length };
    }, { allId, queueId });
  }

  const cases = [
    ['favourites', 'qfa', 'favs', 'favPick328', 'favPickAll328', 'favPickQueue328'],
    ['Watch later', 'qla', 'later', 'laterMany332', 'laterManyAll332', 'laterManyQueue332'],
    ['Recently watched', 'qha', 'hist', 'histMany332', 'histManyAll332', 'histManyQueue332'],
  ];
  for (const [label, prefix, listKey, prefsFlag, allId, queueId] of cases) {
    const out = await caseFor(prefix, listKey, prefsFlag, allId, queueId);
    assert.ok(!out.why, label + ': ' + out.why);
    assert.equal(out.queue, 50, label + ': the queue filled up to its cap: ' + out.queue);
    assert.match(out.toast, /Added to the queue \(2\)/, label + ': the note still says what landed: ' + out.toast);
    assert.match(out.toast, /1 left out - the queue holds 50 videos\./, label + ': and names the video the cap kept out: ' + out.toast);
  }
  assert.deepEqual(errors, []);
  console.log('PASS the favourites, Watch later and history pick bars name what the queue cap kept out');
}).catch(e => { console.error(e); process.exitCode = 1; });
