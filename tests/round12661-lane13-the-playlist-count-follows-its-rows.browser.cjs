// Run with: node tests/round12661-lane13-the-playlist-count-follows-its-rows.browser.cjs
//
// Round 12661 (lane 13): the playlist card's own count line - "2 videos" beside the name, "1/2 watched" under it - is the only
// place a playlist says how much is in it. Nothing in tests/ asserts that line at all, so this pins it against the rows it
// counts: before a removal, after one, and after a reload.
const assert = require('node:assert/strict');
process.chdir(require('node:path').join(__dirname, '..'));

require('./round538-harness.cjs')(async ({ p, boot }) => {
  const thrown = [];
  p.on('pageerror', (e) => thrown.push(String(e.message).split('\n')[0].slice(0, 160)));
  await p.addInitScript(() => {
    if (localStorage.getItem('vp-plcount-seeded')) return;
    localStorage.setItem('vp-plcount-seeded', '1');
    localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], favs: [], later: [], hist: [{ id: 'aaaaaaaaaaa', title: 'Alpha', done: true, dur: 600 }] }));
    localStorage.setItem('vp-playlists.v1', JSON.stringify([{ name: 'Mix one', items: [{ id: 'aaaaaaaaaaa', title: 'Alpha', dur: 600 }, { id: 'bbbbbbbbbbb', title: 'Beta', dur: 900 }] }]));
  });
  await p.setViewportSize({ width: 390, height: 844 });
  await boot();
  await p.waitForTimeout(1800);

  const read = () => p.evaluate(() => {
    const li = document.querySelector('li.pl-item');
    if (!li) return { missing: true };
    const counts = [...li.querySelectorAll('.pl-count')].map((e) => (e.textContent || '').trim());
    const prog = (li.querySelector('.pl-prog') || {}).textContent || '';
    const stored = JSON.parse(localStorage.getItem('vp-playlists.v1') || '[]');
    return { counts, prog, items: stored[0] ? stored[0].items.map((x) => x.id) : null };
  });

  const base = await read();
  assert.equal(base.missing, undefined, 'premise: the playlist card is on screen');
  assert.ok(base.counts.indexOf('2 videos') >= 0, 'premise: the count line reads the two videos it holds: ' + JSON.stringify(base.counts));
  assert.equal(base.prog, '1/2 watched', 'premise: and the watched line counts the one in history: ' + base.prog);
  assert.deepEqual(base.items, ['aaaaaaaaaaa', 'bbbbbbbbbbb'], 'premise: the stored playlist really holds both');

  const pressed = await p.evaluate(() => {
    const b = [...document.querySelectorAll('li.pl-item .pl-acts button')].find((x) => /Remove watched/.test(x.textContent || ''));
    if (!b) return false; b.click(); return true;
  });
  assert.equal(pressed, true, 'the Remove watched chip is offered');
  await p.waitForTimeout(900);
  const after = await read();
  assert.deepEqual(after.items, ['bbbbbbbbbbb'], 'the watched row really left the playlist: ' + JSON.stringify(after.items));
  assert.ok(after.counts.indexOf('1 video') >= 0, 'the count follows the rows, and says one video rather than one videos: ' + JSON.stringify(after.counts));
  assert.equal(after.prog, '0/1 watched', 'and the watched line counts the row that is left: ' + after.prog);

  await p.reload({ waitUntil: 'load' });
  await p.waitForTimeout(1800);
  const reopened = await read();
  assert.ok(reopened.counts.indexOf('1 video') >= 0, 'the count still matches the rows after a reload: ' + JSON.stringify(reopened.counts));
  assert.equal(reopened.prog, '0/1 watched', 'and so does the watched line: ' + reopened.prog);
  assert.deepEqual(reopened.items, ['bbbbbbbbbbb'], 'with the same one row stored');


  // The same claim across tabs: a second page in the same profile empties the playlist, and this page's card has to follow.
  // w12 found three multi-tab staleness bugs tonight, so a count kept in memory at boot is exactly the shape that goes
  // stale - this one does not.
  const p2 = await p.context().newPage();
  await p2.setViewportSize({ width: 390, height: 844 });
  await p2.goto(p.url(), { waitUntil: 'load' });
  await p2.waitForTimeout(1800);
  const secondBase = await read();
  assert.ok(secondBase.counts.indexOf('1 video') >= 0, 'premise: the second tab starts from the same one video: ' + JSON.stringify(secondBase.counts));
  await p2.evaluate(() => {
    const all = JSON.parse(localStorage.getItem('vp-playlists.v1') || '[]');
    all[0].items = all[0].items.filter((x) => x.id !== 'bbbbbbbbbbb');
    localStorage.setItem('vp-playlists.v1', JSON.stringify(all));
  });
  await p.waitForTimeout(1500);
  const acrossTabs = await read();
  await p2.close();
  assert.ok(acrossTabs.counts.indexOf('0 videos') >= 0, 'the card follows another tab emptying the playlist, rather than keeping a count from boot: ' + JSON.stringify(acrossTabs.counts));

  assert.deepEqual(thrown, [], 'the page throws nothing through any of this: ' + JSON.stringify(thrown));
  console.log('PASS the playlist count and its watched line follow the rows, through a removal, a reload and another tab.');
}).catch((e) => { console.error(e); process.exitCode = 1; });
