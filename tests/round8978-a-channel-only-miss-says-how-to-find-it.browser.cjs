// channel:name has the same shape as tag:name - a plain word never matches a channel - so a channel-only
// miss read exactly like a broken search: "Nothing matches. Try another word." over a row whose channel is
// the word typed. The miss names the channel form now, with the count it computed from the rows the scope
// shows, and says nothing when no channel matches. Round 8978.
const assert = require('node:assert/strict');

const mk = (k, t) => ({ id: ('f' + String(k).padStart(4, '0') + 'abcdefghij').slice(0, 11), title: t, dur: 600, ts: Date.now() - k * 60000 });
const favs = [mk(1, 'bravo'), mk(2, 'charlie'), mk(3, 'delta')];

require('./round538-harness.cjs')(async ({ p, errors }) => {
  await p.evaluate(({ lib, chan }) => {
    localStorage.clear();
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', histCap395: 200 }));
    localStorage.setItem('vp-library.v1', JSON.stringify(lib));
    localStorage.setItem('vp-chanmap.v1', JSON.stringify(chan));
  }, { lib: { queue: [], hist: [], favs: favs, later: [] }, chan: { [favs[0].id]: 'Alpha Channel', [favs[1].id]: 'Alpha Two' } });
  await p.reload({ waitUntil: 'domcontentloaded', timeout: 60000 });
  await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 60000 });
  await p.waitForTimeout(1500);

  const msg = () => p.evaluate(() => (document.getElementById('libSearchMsg').textContent || '').replace(/\s+/g, ' ').trim());
  const rows = () => p.evaluate(() => [...document.querySelectorAll('#favList li.lib-item')].filter((li) => li.getBoundingClientRect().height > 0).length);
  const type = async (v) => {
    await p.evaluate((q) => { const s = document.getElementById('libSearch'); s.value = q; s.dispatchEvent(new Event('input', { bubbles: true })); }, v);
    await p.waitForTimeout(600);
  };

  // Two rows are on a channel carrying the word: the miss names the count and the form.
  await type('alpha');
  assert.equal(await rows(), 0, 'a plain word matches no row, because it never matches a channel');
  assert.equal(await msg(), 'Nothing here matches "alpha". 2 rows are on a channel matching alpha - try channel:alpha.',
    'and the miss names the channel form with its count (' + await msg() + ')');

  // The form it names finds the rows.
  await type('channel:alpha');
  assert.equal(await rows(), 2, 'channel:alpha shows both rows (' + await rows() + ')');
  assert.match(await msg(), /Showing 2 of 3 matching rows/, 'and the count says so (' + await msg() + ')');

  // One row: the singular sentence.
  await p.evaluate((chan) => localStorage.setItem('vp-chanmap.v1', JSON.stringify(chan)), { [favs[0].id]: 'Alpha Channel' });
  await type('alpha');
  assert.equal(await msg(), 'Nothing here matches "alpha". 1 row is on a channel matching alpha - try channel:alpha.',
    'one matching channel gets the singular sentence (' + await msg() + ')');

  // No channel carries the word: nothing is said about channels.
  await type('zulu');
  assert.equal(await msg(), 'Nothing matches. Try another word.', 'with no matching channel the miss says only that (' + await msg() + ')');
  assert.doesNotMatch(await msg(), /channel:/, 'and never sends the person to a second empty screen');

  // A tag is named before a channel, because a tag is what the person wrote on the row.
  await p.evaluate((id) => localStorage.setItem('vp-tags.v1', JSON.stringify({ [id]: ['alpha'] })), favs[0].id);
  await type('alpha');
  assert.match(await msg(), /is tagged alpha/, 'a tag match wins over a channel match (' + await msg() + ')');
  await p.evaluate(() => localStorage.setItem('vp-tags.v1', '{}'));

  // A scope without the channel row gets no channel hint.
  await p.evaluate(() => { const b = document.querySelector('#libScope button[data-scope="hist"]'); if (b) b.click(); });
  await type('alpha');
  assert.doesNotMatch(await msg(), /channel:/, 'a scope without the channel row gets no channel hint (' + await msg() + ')');
  await p.evaluate(() => { const b = document.querySelector('#libScope button[data-scope="all"]'); if (b) b.click(); });
  await type('alpha');
  assert.match(await msg(), /try channel:alpha/, 'and it comes back under All (' + await msg() + ')');

  assert.deepEqual(errors, []);
  console.log('PASS a miss that a channel would have found says so, with the count, and says nothing otherwise');
}).catch((e) => { console.error(e); process.exitCode = 1; });
