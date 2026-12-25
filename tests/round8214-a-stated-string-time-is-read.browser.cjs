// Round 8214: a download row whose time is a JSON string lost that time, because the shared cleaner read
// only numbers. A backup that said t:"900" restored that row as if it carried no time, so the ten-row
// window ordered it by file position instead of by age - the same silent reordering 8213 was about,
// arriving through the JSON type of one field. The cleaner now reads a stated time: digits only, finite,
// inside the safe integer range, and takes it as given (no seconds-versus-milliseconds guess).
//
// Pinned here as well, because it is the rule this test leans on and it is easy to "fix" wrongly: a row
// with no usable time keeps its file order, and in a mixed file a timed row outranks an untimed one.
// A known time is the stronger claim; an untimed row's only claim is its position, which cannot be
// compared with a time, so an untimed row is dropped before a timed one and untimed rows fill the
// remaining slots in the order the file wrote them.
const assert = require('node:assert/strict'), fs = require('node:fs');
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await boot();
  if (await p.locator('#library').evaluate(e => e.classList.contains('sec-collapsed'))) await p.locator('#library .sec-toggle').click();
  const [dl] = await Promise.all([p.waitForEvent('download'), p.locator('#libExport').click()]);
  const base = JSON.parse(fs.readFileSync(await dl.path(), 'utf8'));

  const restore = async (rows) => {
    await p.evaluate(() => localStorage.setItem('vp-dl-hist', '[]'));
    const incoming = Object.assign({}, base, { dlHistory: rows });
    await p.evaluate(() => { window.vpConfirm = null; });
    const loaded = p.waitForEvent('load').catch((e) => { throw new Error('round8214-a-stated-string-time-is-read: the page\'s load event never fired within its timeout - the state this guard reads below comes after that load, so a timeout here is the finding, not a slow box: ' + e.message); });
    await p.locator('#libImportFile').setInputFiles({ name: 'dl.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(incoming)) });
    await p.waitForTimeout(2400);
    await loaded; await p.waitForFunction(() => window.__vpMainOk325);
    const stored = await p.evaluate(() => JSON.parse(localStorage.getItem('vp-dl-hist') || '[]'));
    if (await p.locator('#library').evaluate(e => e.classList.contains('sec-collapsed'))) await p.locator('#library .sec-toggle').click();
    return stored;
  };

  // 1. a stated time as a string is read and orders the row; a word and an out-of-range string stay untimed
  const stated = { url: 'https://example.test/stated.mp4', title: 'Stated time', kind: 'video', t: '900' };
  const word = { url: 'https://example.test/word.mp4', title: 'Word time', kind: 'video', t: 'yesterday' };
  const huge = { url: 'https://example.test/huge.mp4', title: 'Huge time', kind: 'video', t: '99999999999999999999' };
  const none = { url: 'https://example.test/none.mp4', title: 'No time', kind: 'video' };
  const one = await restore([word, stated, huge, none]);
  const byUrl = (u) => one.find(r => r.url === u);
  assert.equal(byUrl(stated.url).t, 900, 'the stated string time is read as 900: ' + JSON.stringify(byUrl(stated.url)));
  assert.equal(typeof byUrl(stated.url).t, 'number', 'and it is stored as a number, not the string it came in as');
  assert.equal(byUrl(word.url).t, 0, 'a word is not a time: ' + JSON.stringify(byUrl(word.url)));
  assert.equal(byUrl(huge.url).t, 0, 'a string past the safe integer range is not a time: ' + JSON.stringify(byUrl(huge.url)));
  assert.equal(byUrl(none.url).t, 0, 'a row with no time stays untimed');
  assert.equal(one[0].url, stated.url, 'the timed row sorts to the top: ' + JSON.stringify(one.map(r => r.url.split('/').pop())));
  const untimedOrder = one.slice(1).map(r => r.url);
  assert.deepEqual(untimedOrder, [word.url, huge.url, none.url], 'the untimed rows keep their file order: ' + JSON.stringify(untimedOrder.map(u => u.split('/').pop())));

  // the same time reaches the backup as a number, so a restore of that file carries it on
  const [again] = await Promise.all([p.waitForEvent('download'), p.locator('#libExport').click()]);
  const data = JSON.parse(fs.readFileSync(await again.path(), 'utf8'));
  const exported = (data.dlHistory || []).find(r => r.url === stated.url);
  assert.equal(exported.t, 900, 'the backup carries the time as a number: ' + JSON.stringify(exported));

  // 2. the mixed-file rule, pinned: timed rows take the ten slots first, untimed fill what is left in file order
  const mixed = [];
  for (let i = 0; i < 6; i++) mixed.push({ url: 'https://example.test/m' + i + '.mp4', title: 'Untimed ' + i, kind: 'video' });
  for (let i = 0; i < 6; i++) mixed.push({ url: 'https://example.test/t' + i + '.mp4', title: 'Timed ' + i, kind: 'video', t: 100 + i });
  const kept = await restore(mixed);
  assert.equal(kept.length, 10, 'the window keeps ten of twelve: ' + kept.length);
  assert.deepEqual(kept.map(r => r.url.split('/').pop()), ['t5.mp4', 't4.mp4', 't3.mp4', 't2.mp4', 't1.mp4', 't0.mp4', 'm0.mp4', 'm1.mp4', 'm2.mp4', 'm3.mp4'],
    'timed rows first by time, then the untimed ones in file order: ' + JSON.stringify(kept.map(r => r.url.split('/').pop())));
  assert.ok(!kept.some(r => /m[45]\.mp4$/.test(r.url)), 'the two untimed rows that did not fit are the ones dropped, not a timed row');
  assert.deepEqual(errors, []);
  console.log('PASS a stated string time is read, a word and an out-of-range string are not, and a mixed file ranks timed rows first');
}).catch(e => { console.error(e); process.exitCode = 1; });
