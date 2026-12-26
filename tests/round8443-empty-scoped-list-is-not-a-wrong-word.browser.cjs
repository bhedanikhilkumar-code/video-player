// With the scope narrowed to a list that holds nothing, the box said "Nothing matches. Try another
// word." No word can match a list with no rows, so following the line left the screen exactly as it
// was. The line now says the list is empty and points at the one action that changes the screen:
// clearing the box shows the list's own hint on how to fill it. Round 8443.
const assert = require('node:assert/strict');
const item = (id, title) => ({ id: (id + '0000abcdefghij').slice(0, 11), title, dur: 600, ts: Date.now() });
const EMPTY_LIST = 'Nothing in this list yet. Clear the search to see how to fill it.';

require('./round538-harness.cjs')(async ({ p, errors }) => {
  const boot = async (lib, arch) => {
    await p.evaluate((a) => {
      localStorage.clear();
      localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', histCap395: 200 }));
      localStorage.setItem('vp-library.v1', JSON.stringify(a.lib));
      localStorage.setItem('vp-archive388.v1', JSON.stringify(a.arch));
    }, { lib, arch });
    await p.reload({ waitUntil: 'domcontentloaded', timeout: 60000 });
    await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 60000 });
    await p.waitForTimeout(700);
  };
  const msg = () => p.evaluate(() => (document.getElementById('libSearchMsg').textContent || '').replace(/\s+/g, ' ').trim());
  const scope = async (s) => {
    await p.evaluate((v) => document.querySelector('#libScope button[data-scope="' + v + '"]').click(), s);
    await p.waitForTimeout(350);
  };
  const type = async (v) => {
    await p.evaluate((q) => { const s = document.getElementById('libSearch'); s.value = q; s.dispatchEvent(new Event('input', { bubbles: true })); }, v);
    await p.waitForTimeout(400);
  };
  const shelfLine = () => p.evaluate(() => {
    const ul = document.getElementById('archList388');
    if (!ul || ul.getBoundingClientRect().height === 0) return '';
    return (ul.textContent || '').replace(/\s+/g, ' ').trim();
  });

  // The archive is empty and the scope is Archived: the word is not the cause.
  await boot({ queue: [], hist: [], favs: [item('f1', 'zebra clip')], later: [] }, []);
  await scope('arch');
  await type('zzz');
  assert.equal(await msg(), EMPTY_LIST, 'an empty archived list says it is empty, not that the word is wrong (' + await msg() + ')');
  // The advice changes the screen: clearing the box shows the shelf and its own hint.
  await type('');
  assert.match(await shelfLine(), /Nothing archived yet\. Tap .* on a Watch later row to park a video here\./, 'clearing the box shows how to fill the list: ' + await shelfLine());

  // A word that does match elsewhere keeps the scope sentence and its way out.
  await type('zebra');
  assert.equal(await msg(), 'Nothing in this list. Use Search all lists to find the matches.', 'a word that matches elsewhere still names the scope (' + await msg() + ')');

  // Nothing narrowed: the word is the cause and the line still says so.
  await scope('all');
  await type('zzz');
  assert.equal(await msg(), 'Nothing matches. Try another word.', 'under All, a word that matches nothing still gets the word sentence (' + await msg() + ')');

  // An empty favourites list behaves the same way in its own scope. Something is saved elsewhere, so
  // the library-wide "nothing saved yet" line is not the answer here.
  await boot({ queue: [], hist: [item('h1', 'history clip')], favs: [], later: [] }, []);
  await scope('favs');
  await type('zzz');
  assert.equal(await msg(), EMPTY_LIST, 'an empty favourites list says it is empty too (' + await msg() + ')');

  assert.deepEqual(errors, []);
  console.log('PASS an empty scoped list says it is empty and how to fill it, while the word and scope sentences keep their own cases');
}).catch((e) => { console.error(e); process.exitCode = 1; });
