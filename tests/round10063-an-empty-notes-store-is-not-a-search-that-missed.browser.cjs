// Round 10063: an empty notes store is not a search that missed.
//
// Find in all notes said "No notes match." whenever nothing matched - including on a device with no notes at all, where it
// tells a person their search missed notes they never wrote. The four reasons are different and this is the filter sentence
// standing in for the empty one.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  const seed = (notes) => p.evaluate((store) => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-notes.v1', JSON.stringify(store));
  }, notes);
  const ask = async (word) => {
    await p.waitForTimeout(1400);
    // The finder sits inside the notes card, so it is driven through its own input handler rather than by a click that
    // would have to scroll the card open first.
    await p.evaluate((w) => { const i = document.getElementById('noteFindIn'); i.value = w; i.dispatchEvent(new Event('input', { bubbles: true })); }, word);
    await p.waitForTimeout(700);
    return p.evaluate(() => {
      const msg = document.getElementById('noteFindMsg');
      const out = document.getElementById('noteFindOut');
      return { msg: msg ? msg.textContent.replace(/\s+/g, ' ').trim() : 'missing', chips: out ? out.children.length : -1 };
    });
  };

  await seed({});
  await boot();
  const empty = await ask('chord');
  assert.ok(empty.msg.indexOf('No notes match') < 0, 'a device with no notes is not told its search missed: ' + JSON.stringify(empty));
  assert.ok(empty.msg.indexOf('No notes yet. Write one while a video plays.') >= 0, 'it says the store is empty: ' + JSON.stringify(empty));

  await seed({ vid00000001: 'the chorus is loud', vid00000002: 'bridge', vid00000003: 'outro' });
  await boot();
  const miss = await ask('chord');
  assert.ok(miss.msg.indexOf('No notes match.') >= 0, 'a search that misses in a store with notes still says so: ' + JSON.stringify(miss));

  const hit = await ask('chorus');
  assert.ok(hit.msg.indexOf('Showing 1 of 1') >= 0 && hit.chips === 1, 'a search that matches still counts: ' + JSON.stringify(hit));

  assert.deepEqual(errors, []);
  console.log('PASS an empty notes store is not a search that missed');
}).catch(e => { console.error(e); process.exitCode = 1; });
