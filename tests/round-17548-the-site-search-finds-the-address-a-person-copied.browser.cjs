// Round 17548 (downloader lane): the site search finds a site when a person types the address they copied.
//
// Measured on the base 2026-01-01 11:07 IST against a stub list holding vimeo, vimeo:album and facebook: typing "vimeo"
// drew both vimeo rows, but typing "vimeo.com", "www.vimeo.com", "https://vimeo.com/76979871" or "facebook.com" drew
// nothing and the line under the box read No site matches "vimeo.com". The row exists to answer "can the downloader
// read this site", and the address in a person's address bar is the most natural way to ask it, so the row answered a
// supported site with a no. This guard drives the address forms and keeps the plain-name search, the nothing-matched
// line and the no-flood rule exactly as they are.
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
  { key: 'Vimeo', name: 'vimeo' },
  { key: 'VimeoAlbum', name: 'vimeo:album' },
  { key: 'Facebook', name: 'facebook' },
  { key: 'Streamable', name: 'Streamable' },
];

test(async ({ p }) => {
  const root = process.cwd();
  const step = (v) => {
    const [major, minor] = v.split('.').map(Number);
    return minor >= 9 ? (major + 1) + '.0.0' : major + '.' + (minor + 1) + '.0';
  };
  const here = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8')).version;
  const atBase = JSON.parse(execFileSync('git', ['show', 'HEAD:package.json'], { cwd: root, encoding: 'utf8' })).version;
  const rank = (v) => { const [a, b, c] = v.split('.').map(Number); return a * 10000 + b * 100 + c; };
  assert.ok(rank(here) >= rank(step(atBase)), 'package.json reads at least one step above the base it lands on: base ' + atBase +
    ' -> ' + here + ', one step would be ' + step(atBase));

  await p.route(API + '/health', (r) => r.fulfill({ status: 200, body: 'ok' }));
  await p.route(API + '/sites', (r) => r.fulfill({
    status: 200, contentType: 'application/json',
    body: JSON.stringify({ count: SITES.length, sites: SITES }),
  }));

  const state = () => p.evaluate(() => ({
    count: (document.getElementById('dlSitesCount') || {}).textContent || '',
    rows: Array.from(document.querySelectorAll('#dlSitesList .dl-q-item')).map((r) => r.textContent),
  }));
  const ask = async (q) => {
    await p.locator('#dlSitesQ').fill(q);
    await p.waitForTimeout(250);
    return state();
  };

  await p.locator('#dlSitesSum').click();
  await p.waitForTimeout(800);

  // What already worked: the site's own name, in any case, on the name and on the key.
  const byName = await ask('vimeo');
  assert.deepEqual(byName.rows, ['vimeo', 'vimeo:album'], 'typing the site name still draws its rows: ' + JSON.stringify(byName.rows));
  const byCase = await ask('VIMEO');
  assert.deepEqual(byCase.rows, ['vimeo', 'vimeo:album'], 'and the search still ignores case: ' + JSON.stringify(byCase.rows));

  // The address a person copied: the bare domain, the domain with www, the whole link, and a second site's domain.
  const forms = [
    ['vimeo.com', ['vimeo', 'vimeo:album']],
    ['www.vimeo.com', ['vimeo', 'vimeo:album']],
    ['https://vimeo.com/76979871', ['vimeo', 'vimeo:album']],
    ['http://www.vimeo.com/channels/staffpicks/76979871', ['vimeo', 'vimeo:album']],
    ['facebook.com', ['facebook']],
    ['https://www.facebook.com/watch/?v=1234567890', ['facebook']],
  ];
  for (const [q, want] of forms) {
    const got = await ask(q);
    assert.deepEqual(got.rows, want, 'the address ' + JSON.stringify(q) + ' finds the site it belongs to: ' +
      JSON.stringify(got.rows));
    assert.match(got.count, new RegExp('^' + want.length + ' of ' + SITES.length + ' sites match'),
      'and the line under the box counts the match for ' + JSON.stringify(q) + ': ' + got.count);
  }

  // A site the list does not hold still matches nothing, and says so with the words it used before.
  const absent = await ask('https://www.dailymotion.com/video/x8abc12');
  assert.deepEqual(absent.rows, [], 'a site the server does not list still draws no rows: ' + JSON.stringify(absent.rows));
  assert.match(absent.count, /^No site matches "https:\/\/www\.dailymotion\.com\/video\/x8abc12"\.$/,
    'and the line still names what was typed: ' + absent.count);

  // A one-letter host must not flood the list: the address form is read from the host's first label only when that
  // label can be a name, so x.com matches nothing rather than every row holding an x.
  const short = await ask('x.com');
  assert.deepEqual(short.rows, [], 'a one-letter host draws no rows rather than every row with that letter: ' +
    JSON.stringify(short.rows));
  assert.match(short.count, /^No site matches "x\.com"\.$/, 'and says so: ' + short.count);

  // Clearing the box brings the whole list back, so nothing was narrowed for good.
  const cleared = await ask('');
  assert.equal(cleared.rows.length, SITES.length, 'clearing the box brings every site back: ' + JSON.stringify(cleared.rows));

  console.log('PASS the site search finds a site by the address a person copied, and still says so when it has none');
});
