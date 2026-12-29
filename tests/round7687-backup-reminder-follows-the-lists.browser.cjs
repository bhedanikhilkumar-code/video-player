// Run: node tests/round7687-backup-reminder-follows-the-lists.browser.cjs
// Round 7687: the backup reminder decided its visibility once, at boot. Clear the lists it nags about and it kept
// telling you to export them; save your third video and it would not appear until a reload. It now follows the library.
// Covered direction: the reminder goes away when this tab empties the library (below).
// Not covered, and why: the reminder appearing the moment this tab saves its third video needs a real video added to
// the library in-session, and the harness cannot favourite or queue a video without the real YouTube embed; the queue
// card's links are not library rows. The header says so rather than leaving the gap to be discovered later.
// Also not covered: another tab's write. The reminder counts the in-memory library, and another tab's write does not
// enter this tab's memory until this tab next saves - a documented lead, not a repaint bug.
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  const assert = require('node:assert/strict');
  await boot();
  const card = () => p.evaluate(() => {
    const c = document.getElementById('backupRemind');
    return { hidden: c.hidden, tx: (document.getElementById('backupRemindTx') || {}).textContent || '' };
  });
  const favs = () => p.evaluate(() => (JSON.parse(localStorage.getItem('vp-library.v1') || '{}').favs || []).length);
  // three favourites and no backup yet: the reminder is due
  await p.evaluate(() => {
    localStorage.removeItem('vp-backup-last.v1');
    localStorage.removeItem('vp-backup-snooze.v1');
    localStorage.setItem('vp-library.v1', JSON.stringify({ hist: [], queue: [], later: [], favs: [
      { id: 'aaaaaaaaaaa', title: 'A' }, { id: 'bbbbbbbbbbb', title: 'B' }, { id: 'ccccccccccc', title: 'C' }] }));
  });
  await p.reload({ waitUntil: 'domcontentloaded' });
  await p.waitForFunction(() => window.__vpMainOk325);
  await p.waitForTimeout(500);
  assert.equal((await card()).hidden, false, 'the reminder is due with three saved videos and no backup');
  // clear the favourites through the app: the reminder has nothing left to nag about
  await p.evaluate(() => { window.vpConfirm = async () => true; document.getElementById('favClearBtn').click(); });
  await p.waitForTimeout(500);
  assert.equal(await favs(), 0, 'the favourites are gone from the store');
  assert.equal((await card()).hidden, true, 'and the reminder goes with them instead of asking for a backup of an empty library: ' + JSON.stringify(await card()));
  assert.deepEqual(errors, []);
  console.log('PASS the backup reminder follows the lists it is about');
}).catch(e => { console.error(e); process.exitCode = 1; });
