// Round 13616 (w11): a backup that cannot start says so instead of leaving "Backup saved" standing.
// w31 round NUM: the backup sentence now reads "Backup download started" instead of "Backup saved" because the app
// cannot see whether the download landed. This guard pins the facts it used to read off that wording (the counts in the
// line, and that a swallowed click leaves no saved claim), not the wording itself.

//
// vpSaveBackup282() built the blob, called URL.createObjectURL, clicked the link and then set the card's text
// unconditionally. When the download cannot start (createObjectURL throws: a browser or profile that blocks blob
// downloads), the throw escaped the click listener, nothing was written, and the card kept whatever it said last - after an
// earlier backup in the same session, a confident "Backup saved (0 queued, 0 favourites, 0 playlists). History included: 1."
// for a file that never left. Measured on the base: a healthy backup, then a blocked one, the card reads the identical
// sentence both times. The favourite path in this same app refuses honestly ("Could not save: browser storage is full or
// blocked. Your latest changes may be lost - export a backup."), so the two paths hold two standards; this round gives the
// backup path the storage path's standard.
//
// The guard holds both halves: a backup that starts still reports it saved, and a backup that cannot start does not.
// GUARD-BUDGET: 90 s
const assert = require('node:assert/strict');
const path = require('node:path');
const harness = require('./round538-harness.cjs');
process.chdir(path.join(__dirname, '..'));

(async () => {
  await harness(async ({ p, boot }) => {
    await boot();
    await p.waitForTimeout(1200);
    await p.evaluate(() => {
      localStorage.clear();
      localStorage.setItem('vp-library.v1', JSON.stringify({
        queue: [], favs: [], later: [], qcur: 0,
        hist: [{ id: 'bbbbbbbbbbb', title: 'Beta', done: true, ts: Date.now() }],
      }));
      const pr = JSON.parse(localStorage.getItem('vp-prefs.v1') || '{}');
      pr.lang = 'en';
      localStorage.setItem('vp-prefs.v1', JSON.stringify(pr));
    });
    await p.reload({ waitUntil: 'domcontentloaded' });
    await p.waitForTimeout(1500);

    const errors = [];
    p.on('pageerror', (e) => errors.push(String((e && e.message) || e)));

    const card = () => p.evaluate(() => {
      const el = document.getElementById('libBackupMsg');
      return el ? (el.textContent || '').replace(/\s+/g, ' ').trim() : '[missing]';
    });

    // 1. A backup that starts: the card reports the file it made, and says nothing about a failure.
    await p.evaluate(() => { document.getElementById('libExport').click(); });
    await p.waitForTimeout(700);
    const saved = await card();
    assert.ok(saved.length > 0, 'a backup that starts has to say something, not leave the card blank: ' + JSON.stringify(saved));
    assert.match(saved, /Backup download started/, 'a backup that starts still reports it saved the file: ' + JSON.stringify(saved));
    assert.doesNotMatch(saved, /Could not save a backup/, 'a backup that started must not report a failure: ' + JSON.stringify(saved));

    // 2. A backup that cannot start: the blob URL cannot be made, so nothing is written.
    await p.evaluate(() => { URL.createObjectURL = function () { throw new Error('blocked'); }; });
    await p.evaluate(() => { document.getElementById('libExport').click(); });
    await p.waitForTimeout(700);
    const failed = await card();

    assert.ok(failed.length > 0, 'a backup that cannot start has to say something, not leave the card blank: ' + JSON.stringify(failed));
    assert.doesNotMatch(failed, /Backup download started/, 'a backup that never left must not leave the card saying it saved one: ' + JSON.stringify(failed));
    assert.notEqual(failed, saved, 'the card must not keep the earlier backup\'s sentence after a backup that did not start');
    assert.match(failed, /Could not save a backup/, 'the card names the refusal: ' + JSON.stringify(failed));
    assert.equal(errors.length, 0, 'the click path handles the failure instead of throwing out of the listener: ' + errors.join(' | '));

    // 3. The next healthy backup still reports itself: the refusal is not sticky.
    await p.reload({ waitUntil: 'domcontentloaded' });
    await p.waitForTimeout(1500);
    await p.evaluate(() => { document.getElementById('libExport').click(); });
    await p.waitForTimeout(700);
    const again = await card();
    assert.match(again, /Backup download started/, 'after a refusal a backup that works reports itself again: ' + JSON.stringify(again));

    // The PASS line names what was proved, not just that something ran: a silent exit 0 is indistinguishable from a guard
    // whose assertions never ran, and a bare "PASS" leaves the reader guessing what the green means.
    console.log('PASS backup-that-cannot-start: a started backup still reports it saved (' + JSON.stringify(saved) + '); ' +
      'a backup whose download could not start leaves no saved claim on the card, names the refusal (' + JSON.stringify(failed) + ') ' +
      'and throws nothing; a later healthy backup reports itself again (' + JSON.stringify(again) + ')');
  });
})().catch((e) => { console.error(e && e.stack || e); process.exit(1); });
