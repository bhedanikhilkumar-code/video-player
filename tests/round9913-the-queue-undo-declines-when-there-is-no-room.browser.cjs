// Round 9913 (w18): the queue's row Undo put the row back whatever the queue held, and saveLib's cut to 50 then dropped
// the newest row - measured on the tip: a full queue of 50, this tab removing the first row (49), another tab adding a
// row (50), and the Undo left all 50 originals in with the other tab's row gone, while the note said "Queue restored".
// The row that fell off was the other tab's, silently, which is the worst of the three possible outcomes.
//
// The undo declines when there is no room now, in the words the queue's own add chip already uses
// ("The queue is full (50 videos)."), and withholds the done message through the round 8851 refused-write flag. The
// control in the same guard is the same undo with room left: the row comes back and the note says so, so a fix that
// simply refused every undo cannot pass.
//
// The other tab's add is written the way saveLib writes it. There is no app path to add a queue row without a link and
// a load, and the point of the guard is the undo, not the add.
//
// Mutation check: drop the room check and the first case leaves the restored row in and the other tab's row out.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, c, boot, origin }) => {
  const ids = (n) => { const a = []; for (let i = 1; i <= n; i++) a.push('aaaaaaaaa' + String(i).padStart(2, '0')); return a; };
  const seed = async (n) => {
    await p.evaluate((list) => {
      localStorage.clear();
      localStorage.setItem('vp-tour.v1', '1');
      localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
      localStorage.setItem('vp-library.v1', JSON.stringify({
        favs: [], later: [], hist: [],
        queue: list.map((id) => ({ id, title: 'T' + id.slice(-2), t: 100, done: false }))
      }));
    }, ids(n));
    await p.reload();
    await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 });
    await p.waitForTimeout(900);
  };
  const queue = (pg) => pg.evaluate(() => {
    try { return JSON.parse(localStorage.getItem('vp-library.v1')).queue.map((r) => r.id); } catch (e) { return 'ERR'; }
  });
  const toastText = (pg) => pg.evaluate(() => {
    const t = document.getElementById('vpToast');
    return t ? t.textContent.replace(/\s+/g, ' ').trim() : '';
  });
  const removeFirstRow = (pg) => pg.evaluate(() => {
    const row = document.querySelector('#queueList li');
    if (!row) return false;
    const b = [...row.querySelectorAll('button')].find((x) => /Remove/.test(x.textContent) || /Remove/.test(x.getAttribute('aria-label') || ''));
    if (!b) return false;
    b.click();
    return true;
  });
  const tapUndo = (pg) => pg.evaluate(() => { const b = document.querySelector('.vp-undo'); if (b) { b.click(); return true; } return false; });

  await boot();
  const B = await c.newPage();
  B.on('pageerror', () => {});
  await B.goto(origin + '/?cb=9913', { waitUntil: 'domcontentloaded', timeout: 60000 });
  await B.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 });
  await B.waitForTimeout(900);

  await seed(50);
  assert.equal((await queue(p)).length, 50, 'the queue starts full');
  assert.ok(await removeFirstRow(p), 'the first row offers Remove');
  await p.waitForTimeout(800);
  assert.equal((await queue(p)).length, 49, 'one row is gone');
  await B.evaluate(() => {
    const l = JSON.parse(localStorage.getItem('vp-library.v1'));
    l.queue.push({ id: 'zzzzzzzzzz1', title: 'Newest', t: 1, done: false });
    localStorage.setItem('vp-library.v1', JSON.stringify(l));
  });
  await p.waitForTimeout(600);
  assert.equal((await queue(p)).length, 50, 'the other tab filled the place');

  assert.ok(await tapUndo(p), 'the Undo is on screen');
  await p.waitForTimeout(1000);
  const afterFull = await queue(p);
  assert.equal(afterFull.length, 50, 'the queue is still 50 rows: ' + JSON.stringify(afterFull.length));
  assert.ok(afterFull.indexOf('zzzzzzzzzz1') !== -1, 'the row the other tab added is still there: ' + JSON.stringify(afterFull.slice(-2)));
  assert.equal(afterFull.indexOf('aaaaaaaaa01'), -1, 'and the removed row did not come back past the cap');
  const fullToast = await toastText(p);
  assert.match(fullToast, /queue is full \(50 videos\)/i, 'the note says the queue is full: ' + JSON.stringify(fullToast));
  assert.ok(!/Queue restored/.test(fullToast), 'and it does not claim the queue was restored: ' + JSON.stringify(fullToast));

  await seed(49);
  assert.ok(await removeFirstRow(p), 'the row offers Remove with room in the queue');
  await p.waitForTimeout(800);
  assert.equal((await queue(p)).length, 48, 'one row is gone');
  assert.ok(await tapUndo(p), 'the Undo is on screen');
  await p.waitForTimeout(1000);
  const afterRoom = await queue(p);
  assert.equal(afterRoom.length, 49, 'the row came back: ' + JSON.stringify(afterRoom.length));
  assert.ok(afterRoom.indexOf('aaaaaaaaa01') !== -1, 'and it is the removed row: ' + JSON.stringify(afterRoom.slice(0, 2)));
  assert.match(await toastText(p), /Queue restored/, 'and the note says so');

  await B.close();
  console.log('PASS the queue undo declines with no room and restores with room');
}).catch((e) => { console.error(e); process.exitCode = 1; });
