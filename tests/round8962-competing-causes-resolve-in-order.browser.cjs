// Precedence between the causes that can be true at once, which no pin covered until now: each of
// today's rounds pinned one cause in the state it was found in, and nothing asserted which cause wins
// when two are true. Three competing cells:
//
//   1. an empty scoped list AND a word that matches in another list - the way-out line wins, because
//      clearing the scope shows the match; clearing the box only shows how to fill an empty list.
//   2. a rule-only query whose matches are outside the scope - the scope line wins, because the rules
//      did match something and the Search all lists chip beside the line leads to it. This cell was
//      wrong until round 8962: the line said the rules found nothing while the chip led to a row.
//   3. a rule-only query that matches nothing anywhere - the rules line wins, because there is no word
//      to change and no scope to blame. Round 8962.
const assert = require('node:assert/strict');
const item = (id, title, dur) => ({ id: (id + '0000abcdefghij').slice(0, 11), title, dur, ts: Date.now() });

require('./round538-harness.cjs')(async ({ p, errors }) => {
  await p.evaluate((a) => {
    localStorage.clear();
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', histCap395: 200 }));
    localStorage.setItem('vp-library.v1', JSON.stringify(a.lib));
    localStorage.setItem('vp-archive388.v1', JSON.stringify(a.arch));
  }, {
    lib: { queue: [], hist: [], favs: [item('f1', 'fav long', 900)], later: [] },
    arch: [{ id: 'ar10000abcd', title: 'archived long', dur: 900, ts: Date.now() }]
  });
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

  // 1. Empty playlists scope, word matches the archive: the way out wins over the empty-list line.
  await scope('playlists');
  await type('archived');
  assert.equal(await msg(), 'Nothing in this list. Use Search all lists to find the matches.', 'an empty scope whose word matches elsewhere offers the way out, not how to fill the list (' + await msg() + ')');
  assert.equal(await chip(), 'Search all lists', 'and the chip that leads to the match is there');

  // 2. Rule-only query, matches outside the scope: the scope line wins over the rules line.
  await scope('queue');
  await type('is:long');
  assert.equal(await chip(), 'Search all lists', 'the chip is offered, so a match exists somewhere');
  assert.equal(await msg(), 'Nothing in this list. Use Search all lists to find the matches.', 'and the line names the scope rather than saying the rules found nothing (' + await msg() + ')');

  // 3. Rule-only query, no match anywhere, in a scope that does hold rows: the rules line keeps its
  //    own case. (An empty scope would answer with the empty-list line instead, which is right there -
  //    clearing the box shows how to fill it - so this cell needs a scope with a row in it.)
  await scope('favs');
  await type('is:short');
  assert.equal(await chip(), null, 'no chip, because there is nothing to lead to');
  assert.equal(await msg(), 'Nothing matches these rules.', 'and the rules line says the rules found nothing (' + await msg() + ')');

  assert.deepEqual(errors, []);
  console.log('PASS the competing causes resolve in the order that changes the screen: way out, scope, then rules');
}).catch((e) => { console.error(e); process.exitCode = 1; });
