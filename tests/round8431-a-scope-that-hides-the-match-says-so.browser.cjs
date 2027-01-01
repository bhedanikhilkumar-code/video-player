// With the search scoped to a list that holds no match, and the word matching rows in another list, the
// line said "Nothing matches. Try another word." while the "Search all lists" chip beside it led straight
// to three of them. The word was right and the scope was the reason, so the box blamed the person's typing
// and left them there. The line names the scope now, and the chip it names is on screen in exactly that
// state. Round 8431.
const assert = require('node:assert/strict');
const mk = (k, prefix) => Array.from({ length: k }, (_, i) => ({ id: (prefix + String(i).padStart(4, '0') + 'abcdefghij').slice(0, 11), title: prefix + ' clip ' + i, ts: Date.now() - i * 60000 }));
require('./round538-harness.cjs')(async ({ p, errors }) => {
  const lib = { queue: [], hist: mk(3, 'watched'), favs: [], later: [] };
  await p.evaluate((d) => {
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en' }));
    localStorage.setItem('vp-library.v1', JSON.stringify(d));
  }, lib);
  await p.reload({ waitUntil: 'domcontentloaded', timeout: 60000 });
  await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 60000 });
  await p.waitForTimeout(900);

  const msg = () => p.evaluate(() => (document.getElementById('libSearchMsg') || {}).textContent || '');
  const scopeOf = () => p.evaluate(() => {
    const b = [...document.querySelectorAll('#libScope button')].find((x) => x.getAttribute('aria-pressed') === 'true');
    return b && b.dataset.scope;
  });

  // Scope to Favourites, where nothing matches, and search a word that matches three history rows.
  await p.evaluate(() => {
    const b = [...document.querySelectorAll('#libScope button')].find((x) => x.dataset.scope === 'favs');
    b.click();
  });
  await p.waitForTimeout(300);
  assert.equal(await scopeOf(), 'favs', 'the search is scoped to favourites');
  await p.evaluate(() => {
    const s = document.getElementById('libSearch');
    s.value = 'watched'; s.dispatchEvent(new Event('input', { bubbles: true }));
  });
  await p.waitForTimeout(400);

  const said = await msg();
  assert.doesNotMatch(said, /Try another word/, 'the line does not blame the word when the scope is the reason: ' + JSON.stringify(said));
  assert.match(said, /Nothing in this list/, 'it says nothing is in this list: ' + JSON.stringify(said));
  assert.match(said, /Search all lists/, 'and names the chip that is on screen: ' + JSON.stringify(said));

  const chip = await p.evaluate(() => {
    const b = document.getElementById('libSearchAllBtn5551');
    return b && { hidden: b.hidden, text: b.textContent.trim() };
  });
  assert.ok(chip && !chip.hidden, 'the Search all lists chip is on screen in the state the line names: ' + JSON.stringify(chip));

  // And the chip leads to the matches, so the line and the chip agree.
  await p.evaluate(() => document.getElementById('libSearchAllBtn5551').click());
  await p.waitForTimeout(400);
  assert.equal(await scopeOf(), 'all', 'the chip widens the search to every list');
  assert.match(await msg(), /Showing 3 of 3 (?:matching rows|videos)/, 'and the three matches show (' + await msg() + ')');

  assert.deepEqual(errors, []);
  console.log('PASS a scope that hides the only matches says so, and the chip it names leads to them');
}).catch((e) => { console.error(e); process.exitCode = 1; });
