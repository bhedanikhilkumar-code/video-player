// The search box's accessible name said "Search queue, playlists, favourites and recently watched",
// while the box also searches Watch later and the Archived shelf. It names what the box actually
// searches now, in all three languages.
// Round 5647.
const assert = require('node:assert/strict');
const languageTap = require('./language-tap.cjs');
require('./round538-harness.cjs')(async ({ p, errors, boot }) => {
  const label = () => p.evaluate(() => document.getElementById('libSearch').getAttribute('aria-label'));
  const EN = 'Search your queue, playlists, favourites, Watch later, the archive and recently watched videos';

  await boot();
  await p.waitForTimeout(600);
  assert.equal(await label(), EN, 'the box names every list it searches (' + await label() + ')');
  assert.ok(/Watch later/.test(await label()) && /archive/.test(await label()), 'including Watch later and the archive');

  // The same name in Hindi and Gujarati, not the English one left behind.
  for (const lang of ['hi', 'gu']) {
    for (let i = 0; i < 3 && (await p.evaluate(() => document.documentElement.lang)) !== lang; i++) await languageTap(p);
    await p.waitForTimeout(400);
    const got = await label();
    assert.notEqual(got, EN, lang + ': the label is translated (' + got + ')');
    assert.ok(got.length > 10, lang + ': and it is a real sentence (' + got + ')');
    await p.screenshot({ path: '/downloads/w5-5647-search-label-' + lang + '.png' });
  }

  assert.deepEqual(errors, []);
  console.log('PASS the search box label names every list it searches');
});
