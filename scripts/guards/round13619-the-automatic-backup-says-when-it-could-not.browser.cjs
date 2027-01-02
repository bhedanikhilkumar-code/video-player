// Round 13619 (w11): the automatic backup says when it could not save one.
// w31 round NUM: the backup sentence now reads "Backup download started" instead of "Backup saved" because the app
// cannot see whether the download landed. This guard pins the facts it used to read off that wording (the counts in the
// line, and that a swallowed click leaves no saved claim), not the wording itself.

//
// The 4 s automatic backup (vp-autobk.v1 = "7" or "30", at least three saved videos, no backup newer than that window) ran
// vpSaveBackup282() inside a bare try/catch and then toasted "Backup downloaded automatically." whether or not a file left
// the device. This is the one backup nobody asked for: the person never clicks, so the toast is the only evidence they get,
// and it claims a download that did not happen. Round 13616 gave the clicked path the storage path's standard; this is the
// same function on its other caller.
//
// The guard holds both halves: an automatic backup that starts still reports itself and records that it was made; one that
// cannot start says so, and the record that a backup was made is not written for a file that never left.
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
        queue: [{ id: 'aaaaaaaaaaa', title: 'Alpha' }, { id: 'bbbbbbbbbbb', title: 'Beta' }, { id: 'ccccccccccc', title: 'Gamma' }],
        favs: [], later: [], qcur: 0, hist: [],
      }));
      const pr = JSON.parse(localStorage.getItem('vp-prefs.v1') || '{}');
      pr.lang = 'en';
      localStorage.setItem('vp-prefs.v1', JSON.stringify(pr));
      localStorage.setItem('vp-autobk.v1', '7');
    });
    await p.reload({ waitUntil: 'domcontentloaded' });

    // The toast is transient: the automatic backup fires 4 s after load and the toast hides a few seconds later, so reading
    // it once at a fixed moment is a race. Poll for the first line the app draws and keep it.
    const toastNow = () => p.evaluate(() => {
      const t = document.getElementById('vpToast');
      return t ? (t.textContent || '').replace(/\s+/g, ' ').trim() : '';
    });
    const waitToast = async (ms) => {
      const end = Date.now() + ms;
      let last = '';
      while (Date.now() < end) {
        const t = await toastNow();
        if (t) {
          last = t;
          if (/Backup downloaded automatically|Could not save an automatic backup/.test(t)) return t;
        }
        await p.waitForTimeout(200);
      }
      return last;
    };
    const card = () => p.evaluate(() => {
      const el = document.getElementById('libBackupMsg');
      return el ? (el.textContent || '').replace(/\s+/g, ' ').trim() : '[missing]';
    });
    const marked = () => p.evaluate(() => { try { return Number(localStorage.getItem('vp-backup-last.v1')) > 0; } catch (e) { return 'unreadable'; } });

    // 1. An automatic backup that starts: the toast reports it, and the record that one was made is written.
    const okToast = await waitToast(12000);
    const okMarked = await marked();
    assert.match(okToast, /Backup downloaded automatically/, 'an automatic backup that starts still reports itself: ' + JSON.stringify(okToast));
    assert.equal(okMarked, true, 'an automatic backup that starts records that it was made');

    // 2. An automatic backup that cannot start: the blob URL cannot be made. Put the failure in place before the 4 s timer
    // runs, with the record cleared so the timer is not skipped as too recent.
    await p.evaluate(() => {
      try { localStorage.removeItem('vp-backup-last.v1'); localStorage.removeItem('vp-backup-snooze.v1'); } catch (e) {}
    });
    await p.reload({ waitUntil: 'domcontentloaded' });
    await p.waitForTimeout(900);
    await p.evaluate(() => { URL.createObjectURL = function () { throw new Error('blocked'); }; });
    const badToast = await waitToast(12000);
    const badCard = await card();
    const badMarked = await marked();

    assert.ok(badToast.length > 0 && badToast !== '[no toast]', 'an automatic backup that cannot start has to say something: ' + JSON.stringify(badToast));
    assert.doesNotMatch(badToast, /Backup downloaded automatically/, 'an automatic backup that never left must not say it downloaded: ' + JSON.stringify(badToast));
    assert.match(badToast, /Could not save an automatic backup/, 'the toast names the refusal: ' + JSON.stringify(badToast));
    assert.doesNotMatch(badCard, /Backup download started/, 'the card must not claim a backup either: ' + JSON.stringify(badCard));
    assert.equal(badMarked, false, 'a backup that never left is not recorded as made');

    // The PASS line names what was proved, not just that something ran.
    console.log('PASS automatic-backup-that-cannot-start: a started automatic backup still toasts ' + JSON.stringify(okToast) +
      ' and records it; one whose download could not start toasts ' + JSON.stringify(badToast) + ', leaves the card at ' +
      JSON.stringify(badCard) + ' with no saved claim, and writes no record that a backup was made');
  });
})().catch((e) => { console.error(e && e.stack || e); process.exit(1); });
