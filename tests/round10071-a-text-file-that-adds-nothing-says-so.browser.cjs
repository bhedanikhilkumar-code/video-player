// Run: node tests/round10071-a-text-file-that-adds-nothing-says-so.browser.cjs
// Round 10071: Add links from a text file rewrote the add button's own line whenever it thought something happened,
// so a file whose only link was already queued read "Added 0 to the queue. 2 links kept in the box - make room in the
// queue and add again." Both halves were false: nothing was added (round 9312c named that state as a state on the
// paste path), and the "2 links" were the title line and the link, with the queue nowhere near full.
const assert = require('node:assert/strict');
const fs = require('node:fs');
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await p.evaluate(() => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [{ id: 'aaaaaaaaaaa', title: 'Already queued' }], favs: [], later: [], hist: [] }));
  });
  await boot();
  await p.waitForFunction(() => window.__vpMainOk325);
  const msg = () => p.evaluate(() => (document.getElementById('plPasteMsg') || {}).textContent.trim());
  const queue = () => p.evaluate(() => ((JSON.parse(localStorage.getItem('vp-library.v1') || '{}').queue) || []).map(x => x.id));

  const clearBox = () => p.evaluate(() => { const b = document.getElementById('plPasteBox'); if (b) b.value = ''; });
  const already = '/tmp/round10071-already.txt';
  fs.writeFileSync(already, '1. Already queued\nhttps://youtu.be/aaaaaaaaaaa\n');
  await p.setInputFiles('#queueTxtFile', already);
  await p.waitForTimeout(1000);
  const m1 = await msg();
  assert.doesNotMatch(m1, /Added 0 to the queue/, 'nothing added is a state, not a count of zero: ' + JSON.stringify(m1));
  assert.doesNotMatch(m1, /make room in the queue/, 'the queue was not full, so it is not the reason: ' + JSON.stringify(m1));
  assert.match(m1, /^Nothing was added\./, 'the line says what happened: ' + JSON.stringify(m1));
  assert.deepEqual(await queue(), ['aaaaaaaaaaa'], 'and the queue is what it was');

  await clearBox();
  const empty = '/tmp/round10071-nolinks.txt';
  fs.writeFileSync(empty, 'no links in this file at all\n');
  await p.setInputFiles('#queueTxtFile', empty);
  await p.waitForTimeout(1000);
  const m2 = await msg();
  assert.doesNotMatch(m2, /Added 0 to the queue/, 'a file with no links does not add zero: ' + JSON.stringify(m2));
  assert.equal(m2, 'Nothing was added.', 'and says so: ' + JSON.stringify(m2));

  await clearBox();
  const good = '/tmp/round10071-good.txt';
  fs.writeFileSync(good, '1. A new one\nhttps://youtu.be/bbbbbbbbbbb\n');
  await p.setInputFiles('#queueTxtFile', good);
  await p.waitForTimeout(1000);
  const m3 = await msg();
  assert.equal(m3, 'Added 1 to the queue.', 'a file that lands still says what it added: ' + JSON.stringify(m3));
  assert.deepEqual(await queue(), ['aaaaaaaaaaa', 'bbbbbbbbbbb'], 'and the row is in the queue');

  assert.deepEqual(errors, []);
  console.log('PASS a text file that adds nothing says so, and one that adds a row still counts it');
}).catch(e => { console.error(e); process.exitCode = 1; });
