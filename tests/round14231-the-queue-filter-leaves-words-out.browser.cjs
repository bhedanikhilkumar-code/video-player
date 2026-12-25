// Round w27 (lane w27, library search): the queue's own Filter box answers a leave-out word the way the search box does.
//
// The queue card carries its own box (#qFilter297) beside the library search box, and since round 5579 it answers the
// search box's operators. A leave-out word was not one of them: measured on the base (b0fa590) with six queue rows -
// "Video Alpha long", "Video Bravo short", "Video Charlie long", "Video Delta short", "Video Echo", "Video Foxtrot" -
//
//   "-short"  -> "No queue rows match."        and 0 rows, while the library box on the same page showed 4
//   "-alpha"  -> "No queue rows match."        and 0 rows, while the library box showed 5
//   "-zzzz"   -> "No queue rows match."        and 0 rows, while the library box showed 6 (nothing carries "zzzz")
//   "-long"   -> "No queue rows match."        and 0 rows, while the library box showed 4
//
// The raw substring path read the row for the string "-short", which no row carries, so a word whose whole job is to leave
// rows out hid the entire queue and said no row matched. Any query the substring path cannot answer - an operator, a
// leave-out word, a quoted phrase - is answered by the library's predicate now; a single plain word keeps reading the row's
// own text.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  const now = Date.now();
  const rows = [
    ['aaaaaaaaaaa', 'Video Alpha long', 900], ['bbbbbbbbbbb', 'Video Bravo short', 45], ['ccccccccccc', 'Video Charlie long', 1200],
    ['ddddddddddd', 'Video Delta short', 60], ['eeeeeeeeeee', 'Video Echo', 300], ['fffffffffff', 'Video Foxtrot', 200]
  ].map(([id, title, dur], i) => ({ id, title, dur, ts: now - (6 - i) * 60000 }));
  await p.evaluate((rows) => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-library.v1', JSON.stringify({ queue: rows, favs: [], later: [], hist: [] }));
  }, rows);
  await boot();
  await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 });
  await p.waitForTimeout(1000);
  await p.evaluate(() => { try { window.vpExpandSection('library'); } catch (e) {} });
  await p.waitForTimeout(300);

  const screen = () => p.evaluate(() => {
    const vis = (li) => li.getClientRects().length > 0 && li.offsetParent !== null;
    const names = Array.from(document.querySelectorAll('#queueList .lib-item')).filter(vis).map((li) => {
      const sp = li.querySelector('.lib-open span');
      return (sp ? sp.textContent : li.textContent || '').replace(/\s+/g, ' ').trim();
    });
    const q = (s) => { const e = document.querySelector(s); return e ? (e.textContent || '').replace(/\s+/g, ' ').trim() : null; };
    return { rows: names, qmsg: q('#qFilterMsg297'), libmsg: q('#libSearchMsg') };
  });
  const inQueue = async (v) => {
    await p.evaluate((v) => { const b = document.querySelector('#qFilter297'); b.value = v; b.dispatchEvent(new Event('input', { bubbles: true })); }, v);
    await p.waitForTimeout(700);
    return screen();
  };
  const inLibrary = async (v) => {
    await p.evaluate((v) => { const b = document.querySelector('#libSearch'); b.value = v; b.dispatchEvent(new Event('input', { bubbles: true })); }, v);
    await p.waitForTimeout(800);
    return screen();
  };

  const base = await screen();
  assert.equal(base.rows.length, 6, 'the queue starts with its six rows: ' + JSON.stringify(base.rows));

  // A leave-out word leaves rows out, in the queue's box as in the library's.
  const short = await inQueue('-short');
  assert.deepEqual(short.rows, ['Video Alpha long', 'Video Charlie long', 'Video Echo', 'Video Foxtrot'],
    'a leave-out word leaves out the rows that carry it: ' + JSON.stringify({ rows: short.rows, msg: short.qmsg }));
  assert.match(short.qmsg || '', /^4 of 6 shown$/, 'and the line counts the four that are left: ' + JSON.stringify(short.qmsg));

  // A leave-out word nobody carries leaves the whole queue.
  const zzzz = await inQueue('-zzzz');
  assert.equal(zzzz.rows.length, 6, 'a leave-out word that nothing carries leaves every row: ' + JSON.stringify({ rows: zzzz.rows, msg: zzzz.qmsg }));
  assert.match(zzzz.qmsg || '', /^6 of 6 shown$/, 'and the line says so: ' + JSON.stringify(zzzz.qmsg));

  // One row out, and a word that names a row.
  const alpha = await inQueue('-alpha');
  assert.equal(alpha.rows.length, 5, 'one row leaves when one row carries the word: ' + JSON.stringify(alpha.rows));

  // The two boxes agree on the same word.
  const q4 = await inQueue('-long');
  const l4 = await inLibrary('-long');
  assert.equal(q4.rows.length, 4, 'the queue box leaves out the long rows: ' + JSON.stringify({ rows: q4.rows, msg: q4.qmsg }));
  assert.equal(l4.rows.length, q4.rows.length, 'and the search box on the same page agrees: ' + JSON.stringify({ queueBox: q4.rows.length, searchBox: l4.rows.length }));

  // Controls: what the box already did, unchanged.
  await inLibrary('');
  const plain = await inQueue('short');
  assert.deepEqual(plain.rows, ['Video Bravo short', 'Video Delta short'], 'a plain word still reads the row text: ' + JSON.stringify(plain.rows));
  const op = await inQueue('is:short');
  assert.equal(op.rows.length, 2, 'an operator still answers by the library rule: ' + JSON.stringify(op.rows));
  const neg = await inQueue('-is:short');
  assert.equal(neg.rows.length, 4, 'and a negated operator still works: ' + JSON.stringify(neg.rows));
  console.log('queue box: -short ' + short.rows.length + ', -zzzz ' + zzzz.rows.length + ', -alpha ' + alpha.rows.length
    + ', -long ' + q4.rows.length + ' (search box ' + l4.rows.length + '), plain "short" ' + plain.rows.length + ', is:short ' + op.rows.length + ', -is:short ' + neg.rows.length);
});
