// Run: node tests/round14783-the-bundle-review-names-the-size-it-shows.browser.cjs
// Round 14783 (w19): the review list under an offline bundle names each file's size in the app's own words. Measured on
// the base: a bundle of two copies, 7,671 and 20,000 bytes, verified as "Bundle verified: 2 files, 27 KB" and listed as
// "shelf-big.mp4 - 0.0 MB" and "shelf-test.mp4 - 0.0 MB" - the row read whole megabytes, so everything under 52 KB said
// 0.0 MB on the screen that asks a person to review sizes before restoring.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const R = __dirname + '/';
require(R + 'round538-harness.cjs')(async ({ p, boot }) => {
  await p.setViewportSize({ width: 390, height: 844 });
  await boot();
  await p.evaluate(() => { localStorage.clear(); localStorage.setItem('vp-tour.v1', '1'); localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true })); });
  await boot();
  // The shelf card is built after boot, so wait for it instead of reading once.
  const openShelf = async () => {
    for (let i = 0; i < 15; i += 1) {
      const ok = await p.evaluate(() => {
        const d = Array.from(document.querySelectorAll('details')).find((x) => /Offline file shelf/i.test(x.textContent || ''));
        if (d) { d.open = true; return true; }
        return false;
      });
      if (ok) return true;
      await p.waitForTimeout(200);
    }
    return false;
  };
  assert.ok(await openShelf(), 'the offline file shelf is on the page');
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'vp-bundle-'));
  const small = path.join(tmp, 'small.mp4');
  fs.writeFileSync(small, Buffer.alloc(7671, 7));
  const cp = p.waitForEvent('filechooser', { timeout: 20000 }).catch(() => null);
  await p.evaluate(() => {
    const d = Array.from(document.querySelectorAll('details')).find((x) => /Offline file shelf/i.test(x.textContent || ''));
    const b = Array.from(d.querySelectorAll('button')).find((x) => /Save|Choose|Pick/i.test(x.textContent || ''));
    if (b) b.click();
  });
  const ch = await cp;
  assert.ok(ch, 'the shelf opened its file picker');
  await ch.setFiles(small);
  await p.waitForFunction(() => (Number(window.__vpShelfBytes432) || 0) > 0, null, { timeout: 30000 });
  // export the bundle
  const dlp = p.waitForEvent('download', { timeout: 30000 }).catch(() => null);
  await p.evaluate(() => {
    const d = Array.from(document.querySelectorAll('details')).find((x) => /Offline file shelf/i.test(x.textContent || ''));
    const b = Array.from(d.querySelectorAll('button')).find((x) => /bundle/i.test(x.textContent || ''));
    if (b) b.click();
  });
  const dl = await dlp;
  assert.ok(dl, 'the shelf produced a bundle file');
  const bundle = path.join(tmp, 'bundle.vpoffline');
  await dl.saveAs(bundle);
  // clear the copies, then preview the bundle
  await p.evaluate(() => {
    const d = Array.from(document.querySelectorAll('details')).find((x) => /Offline file shelf/i.test(x.textContent || ''));
    const b = Array.from(d.querySelectorAll('button')).find((x) => /Remove all offline copies/i.test(x.textContent || ''));
    if (b) b.click();
  });
  await p.waitForTimeout(700);
  await p.evaluate(() => { const cs = Array.from(document.querySelectorAll('#vpAskBg .vp-ask-row .chip')); (cs.find((c) => /Remove|Delete|Yes/i.test((c.textContent || '').trim())) || cs[cs.length - 1]).click(); });
  await p.waitForTimeout(2000);
  const ip = p.waitForEvent('filechooser', { timeout: 20000 }).catch(() => null);
  await p.evaluate(() => { const b = document.getElementById('offlineBundlePick437'); if (b) b.click(); });
  const ich = await ip;
  assert.ok(ich, 'the bundle picker opened');
  await ich.setFiles(bundle);
  await p.waitForFunction(() => {
    const r = document.getElementById('offlineBundleReview437');
    return r && r.querySelectorAll('li').length > 0;
  }, null, { timeout: 30000 });
  const view = await p.evaluate(() => ({
    review: (document.getElementById('offlineBundleReview437') || {}).textContent || '',
    status: (document.getElementById('offlineBundleImportStatus437') || {}).textContent || ''
  }));
  assert.equal(/0\.0 MB/.test(view.review), false, 'the review does not round a real size away: ' + JSON.stringify(view));
  assert.ok(/7\.5 KB|7\.6 KB|7 KB|7671|7\.7 KB/.test(view.review), 'the review names the size it holds: ' + JSON.stringify(view));
  process.exit(0);
}).catch((e) => { console.log('FAILED ' + (e && e.message || e)); process.exit(1); });
