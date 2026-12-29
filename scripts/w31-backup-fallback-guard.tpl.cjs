// Round %NUM% (w31): a backup names the route that always works, and does not claim a file it cannot see.
//
// vpSaveBackup282() writes "Backup saved (N queued, M favourites, P playlists)." as soon as the anchor click does not
// throw. Round 13616 made the throwing case honest; a browser that swallows the click - no throw, no download - still
// leaves that confident sentence over an empty downloads folder. Measured on the base: with HTMLAnchorElement.click
// stubbed to a no-op (a silent block, the way Chrome refuses repeated automatic downloads) the card reads the same
// "Backup saved (...)" as a backup that really landed.
//
// The guard holds three halves: a backup that lands says the download started and names Copy backup; a backup whose click
// was swallowed makes no saved claim and still names Copy backup; and the chip it names really puts the same backup on
// the clipboard, counts and all.
// GUARD-BUDGET: 120 s
const assert = require('node:assert/strict');
const path = require('node:path');
const harness = require('./round538-harness.cjs');
process.chdir(path.join(__dirname, '..'));

const ROWS = (n, pre) => Array.from({ length: n }, (_, i) => ({
  id: pre + String(i).padStart(10, '0'), title: 'Row ' + i + ' title', ts: 1 + i,
}));

(async () => {
  await harness(async ({ p, boot }) => {
    await boot();
    await p.waitForTimeout(1200);
    await p.evaluate((lib) => {
      localStorage.clear();
      localStorage.setItem('vp-library.v1', JSON.stringify(lib));
      const pr = JSON.parse(localStorage.getItem('vp-prefs.v1') || '{}');
      pr.lang = 'en';
      localStorage.setItem('vp-prefs.v1', JSON.stringify(pr));
    }, { queue: ROWS(20, 'q'), favs: ROWS(200, 'f'), later: [], hist: [], qcur: 0 });
    await p.reload({ waitUntil: 'domcontentloaded' });
    await p.waitForTimeout(1500);
    try { await p.context().grantPermissions(['clipboard-read', 'clipboard-write']); } catch (e) {}

    const errors = [];
    p.on('pageerror', (e) => errors.push(String((e && e.message) || e)));

    const card = () => p.evaluate(() => {
      const el = document.getElementById('libBackupMsg');
      return el ? (el.textContent || '').replace(/\s+/g, ' ').trim() : '[missing]';
    });

    // 1. A backup that lands: a download starts, the card names the way out, and the chip it names is on screen.
    const first = p.waitForEvent('download', { timeout: 8000 }).catch(() => null);
    await p.evaluate(() => { document.getElementById('libExport').click(); });
    const dl = await first;
    assert.ok(dl, 'the healthy export starts a download');
    const landed = await card();
    assert.match(landed, /Backup download started \(20 queued, 200 favourites, 0 playlists\)/,
      'the card names what the file holds: ' + JSON.stringify(landed));
    assert.match(landed, /Copy backup/, 'the card names Copy backup as the route when no file appears: ' + JSON.stringify(landed));
    assert.doesNotMatch(landed, /\bsaved\b/i, 'the card does not claim a file it cannot see: ' + JSON.stringify(landed));
    const chipShown = await p.evaluate(() => {
      const b = document.getElementById('libCopyBackup');
      if (!b) return 'missing';
      const r = b.getBoundingClientRect();
      return r.width > 0 && r.height > 0 && !b.hidden ? 'shown' : 'hidden';
    });
    assert.equal(chipShown, 'shown', 'the chip the card names is on screen');

    // 2. A swallowed click: no throw, no download. The card must not claim a saved file, and must still name the route.
    await p.evaluate(() => {
      window.__vpSwallow = HTMLAnchorElement.prototype.click;
      HTMLAnchorElement.prototype.click = function () { /* a browser that silently blocks the download */ };
    });
    let swallowedDownload = false;
    const swallowWait = p.waitForEvent('download', { timeout: 3000 }).then(() => { swallowedDownload = true; }).catch(() => {});
    await p.evaluate(() => { document.getElementById('libBackupMsg').textContent = ''; document.getElementById('libExport').click(); });
    await swallowWait;
    const blocked = await card();
    await p.evaluate(() => { HTMLAnchorElement.prototype.click = window.__vpSwallow; });
    assert.equal(swallowedDownload, false, 'the stubbed click starts no download');
    assert.ok(blocked.length > 0, 'a backup whose click was swallowed still says something: ' + JSON.stringify(blocked));
    assert.doesNotMatch(blocked, /\bsaved\b/i, 'a backup that never left must not leave a saved claim: ' + JSON.stringify(blocked));
    assert.match(blocked, /Copy backup/, 'the swallowed case names the route that always works: ' + JSON.stringify(blocked));

    // 3. The route works: the chip puts the same backup on the clipboard, and its counts match the store.
    await p.evaluate(() => { document.getElementById('libCopyBackup').click(); });
    await p.waitForTimeout(600);
    const clip = await p.evaluate(() => navigator.clipboard.readText().catch(() => ''));
    assert.ok(clip && clip.length > 100, 'Copy backup puts the backup on the clipboard: ' + String(clip).slice(0, 80));
    const parsed = JSON.parse(clip);
    assert.equal(parsed.app, 'hd-video-player', 'the clipboard holds this app\'s backup');
    assert.equal(parsed.queue.length, 20, 'the copied backup carries the queue the card counted');
    assert.equal(parsed.favourites.length, 200, 'the copied backup carries the favourites the card counted');
    const chipSaid = await card();
    assert.match(chipSaid, /copied/i, 'the card says the backup was copied: ' + JSON.stringify(chipSaid));
    assert.equal(errors.length, 0, 'no page errors on either path: ' + errors.join(' | '));

    console.log('PASS backup-names-the-route: landed card ' + JSON.stringify(landed) + '; swallowed card ' +
      JSON.stringify(blocked) + '; clipboard backup queue ' + parsed.queue.length + ' favourites ' + parsed.favourites.length +
      '; chip said ' + JSON.stringify(chipSaid));
  });
})().catch((e) => { console.error(e && e.stack || e); process.exit(1); });
