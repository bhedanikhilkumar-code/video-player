// Another competing cell, found by asking which causes can be true at once. With the scope on Queue
// and the word matching a favourite that the favourites card's Hide shorts chip is hiding, the line
// said "Nothing matches. Try another word." - about a word that does match, and the way-out chip was
// not offered, because a match hidden by a row chip in another list did not count as a match
// anywhere. Following the advice changed nothing. The way out now appears and the line names the
// scope; tapping it lands where the chip sentence explains the chip (round 8432). Round 8963.
const assert = require('node:assert/strict');
const item = (id, title, dur) => ({ id: (id + '0000abcdefghij').slice(0, 11), title, dur, ts: Date.now() });

require('./round538-harness.cjs')(async ({ p, errors }) => {
  await p.evaluate((lib) => {
    localStorage.clear();
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', histCap395: 200 }));
    localStorage.setItem('vp-library.v1', JSON.stringify(lib));
  }, { queue: [item('q1', 'queue long', 900)], hist: [], favs: [item('f1', 'zebra short', 45)], later: [] });
  await p.reload({ waitUntil: 'domcontentloaded', timeout: 60000 });
  await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 60000 });
  await p.waitForTimeout(900);

  const msg = () => p.evaluate(() => (document.getElementById('libSearchMsg').textContent || '').replace(/\s+/g, ' ').trim());
  const chip = () => p.evaluate(() => {
    const b = document.getElementById('libSearchAllBtn5551');
    return b && b.getBoundingClientRect().height > 0 ? b.textContent.trim() : null;
  });
  const scope = async (s) => {
    await p.evaluate((v) => document.querySelector('#libScope button[data-scope="' + v + '"]').click(), s);
    await p.waitForTimeout(300);
  };
  const type = async (v) => {
    await p.evaluate((q) => { const s = document.getElementById('libSearch'); s.value = q; s.dispatchEvent(new Event('input', { bubbles: true })); }, v);
    await p.waitForTimeout(350);
  };
  const click = async (id) => {
    await p.evaluate((i) => document.getElementById(i).click(), id);
    await p.waitForTimeout(400);
  };

  // Hide shorts on: the only row the word matches is a 45-second favourite, so the chip hides it.
  await click('favShortsBtn');
  await type('zebra');

  // Under All the chip is the cause, and the line says so (round 8432's sentence).
  await scope('all');
  assert.equal(await msg(), 'Nothing matches while these filters are on.', 'under All the chip is what hides the match (' + await msg() + ')');

  // Scoped to Queue, the scope is the cause: the word does match, and the way out must be offered.
  await scope('queue');
  assert.equal(await chip(), 'Search all lists', 'the way out is offered, because the word does match a row somewhere');
  assert.equal(await msg(), 'Nothing in this list. Use Search all lists to find the matches.', 'and the line names the scope instead of blaming the word (' + await msg() + ')');

  // Tapping it lands where the chip sentence explains the chip, so the advice really does lead on.
  await p.evaluate(() => document.getElementById('libSearchAllBtn5551').click());
  await p.waitForTimeout(500);
  assert.equal(await msg(), 'Nothing matches while these filters are on.', 'the way out leads to the state that explains the chip (' + await msg() + ')');

  assert.deepEqual(errors, []);
  console.log('PASS a match hidden by a row chip in another list counts as a match somewhere, so the scope is named and the way out is offered');
}).catch((e) => { console.error(e); process.exitCode = 1; });
