// Round 13215 (downloader lane): the card shows the sites the free server can read, and searches them.
//
// Round 13192 gave the server GET /sites - every extractor it actually runs, minus YouTube. Nothing on the card used it,
// so on the base a link from a site the server reads and one from a site it cannot looked the same until the lookup
// failed, and the only way to find out was to try. This guard stubs /sites and drives the row: it is closed until a
// person opens it, opening it asks the server once, the summary and the count name the server's own number, the search
// narrows the rows by name or by key, a search that matches nothing says so, and reopening the row does not ask again.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');
const test = require('./round538-harness.cjs');

const API = 'https://vp-downloader.onrender.com';
const SITES = [
  { key: 'TikTok', name: 'TikTok' },
  { key: 'Ted', name: 'TED' },
  { key: 'soundcloud', name: 'SoundCloud' },
  { key: 'streamable', name: 'Streamable' },
  { key: 'vimeo', name: 'Vimeo' },
];

test(async ({ p }) => {
  // The version this round owns: exactly one step above the base it lands onto, derived at landing time. HEAD is the
  // base here, because a landing runs this before it commits.
  const root = process.cwd();
  const step = (v) => {
    const [major, minor] = v.split('.').map(Number);
    return minor >= 9 ? (major + 1) + '.0.0' : major + '.' + (minor + 1) + '.0';
  };
  const here = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8')).version;
  const atBase = JSON.parse(execFileSync('git', ['show', 'HEAD:package.json'], { cwd: root, encoding: 'utf8' })).version;
  assert.equal(here, step(atBase), 'package.json reads exactly one step above the base it lands on: base ' + atBase +
    ' -> ' + here + ', expected ' + step(atBase));

  let asked = 0;
  await p.route(API + '/health', (r) => r.fulfill({ status: 200, body: 'ok' }));
  await p.route(API + '/sites', async (r) => {
    asked++;
    await r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ count: SITES.length, sites: SITES }) });
  });

  const state = () => p.evaluate(() => {
    const box = document.getElementById('dlSites');
    const rows = Array.from(document.querySelectorAll('#dlSitesList .dl-q-item')).map((r) => r.textContent);
    return {
      there: !!box,
      open: !!(box && box.open),
      sum: (document.getElementById('dlSitesSum') || {}).textContent || '',
      count: (document.getElementById('dlSitesCount') || {}).textContent || '',
      yt: (document.getElementById('dlSitesYt') || {}).textContent || '',
      q: (document.getElementById('dlSitesQ') || {}).placeholder || '',
      rows: rows,
    };
  });

  const closed = await state();
  assert.equal(closed.there, true, 'the card has a row for the sites the server can read: ' + JSON.stringify(closed));
  assert.equal(closed.open, false, 'and it stays closed until a person opens it');
  assert.match(closed.sum, /Sites the downloader can read/, 'the closed row says what it holds (' + closed.sum + ')');
  assert.equal(asked, 0, 'nothing is asked of the server until the row is opened: ' + asked);

  await p.locator('#dlSitesSum').click();
  await p.waitForTimeout(800);
  const opened = await state();
  assert.equal(opened.open, true, 'opening the row opens it');
  assert.equal(asked, 1, 'and asks the server for the list once: ' + asked);
  assert.match(opened.sum, /\(5\)/, 'the row names the count the server gave (' + opened.sum + ')');
  assert.match(opened.count, /5 sites/, 'and the line under it says the same number (' + opened.count + ')');
  assert.deepEqual(opened.rows, ['TikTok', 'TED', 'SoundCloud', 'Streamable', 'Vimeo'], 'one row per site: ' + JSON.stringify(opened.rows));
  assert.match(opened.yt, /YouTube links play in the player above/, 'the row says where a YouTube link plays (' + opened.yt + ')');
  assert.match(opened.q, /Search a site/, 'and the box says what it searches (' + opened.q + ')');

  await p.locator('#dlSitesQ').fill('tik');
  await p.waitForTimeout(300);
  const byName = await state();
  assert.deepEqual(byName.rows, ['TikTok'], 'typing narrows the rows by name: ' + JSON.stringify(byName.rows));
  assert.match(byName.count, /1 of 5 sites match "tik"/, 'and the line says how many of how many (' + byName.count + ')');

  await p.locator('#dlSitesQ').fill('clou');
  await p.waitForTimeout(300);
  const byKey = await state();
  assert.deepEqual(byKey.rows, ['SoundCloud'], 'a site matches on its name too, in any case: ' + JSON.stringify(byKey.rows));

  await p.locator('#dlSitesQ').fill('zzz');
  await p.waitForTimeout(300);
  const none = await state();
  assert.equal(none.rows.length, 0, 'a search that matches nothing draws no rows: ' + JSON.stringify(none.rows));
  assert.match(none.count, /No site matches "zzz"/, 'and says so rather than looking empty (' + none.count + ')');

  await p.locator('#dlSitesQ').fill('');
  await p.waitForTimeout(200);
  await p.locator('#dlSitesSum').click();
  await p.waitForTimeout(200);
  await p.locator('#dlSitesSum').click();
  await p.waitForTimeout(500);
  const again = await state();
  assert.equal(again.rows.length, 5, 'clearing the search brings every site back: ' + JSON.stringify(again.rows));
  assert.equal(asked, 1, 'the answer is kept for the page, so reopening the row does not ask the server again: ' + asked);

  console.log('round13215: the card lists the sites the server can read, searches them, and says where YouTube plays');
});
