// Round 9412: the store classification says every store is either carried by the backup or device-only with a reason, and
// the other half of that contract is that a carried store really comes back. Round 9406 proved it for one store; this is
// the whole set a person would miss on a new phone - the library (queue, favourites, history), named moments, the
// followed-channel list, the per-video memory and the playlists - driven through the app's own export and import, with
// the confirm the import asks for answered. The file itself was audited field by field first: it carries all five.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  const store = (k) => p.evaluate((kk) => { try { return localStorage.getItem(kk); } catch (e) { return 'ERR'; } }, k);
  await boot();
  await p.evaluate(() => {
    localStorage.clear();
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [{ id: 'dQw4w9WgXcQ', title: 'Queued' }], favs: [{ id: '9bZkp7q19f0', title: 'Fav' }], later: [], hist: [{ id: 'kJQP7kiw5Fk', title: 'Hist', ts: Date.now(), t: 12, dur: 100 }], qcur: null }));
    localStorage.setItem('vp-marks.v1', JSON.stringify({ dQw4w9WgXcQ: [{ t: 30, name: 'A moment' }] }));
    localStorage.setItem('vp-chans.v1', JSON.stringify([{ n: 'Carried Channel', u: '' }]));
    localStorage.setItem('vp-vmem.v1', JSON.stringify({ dQw4w9WgXcQ: { speed: 1.5, ts: Date.now() } }));
    localStorage.setItem('vp-playlists.v1', JSON.stringify([{ name: 'List A', items: [{ id: 'kJQP7kiw5Fk', title: 'Hist' }] }]));
  });
  await p.reload(); await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 }); await p.waitForTimeout(800);
  const [download] = await Promise.all([
    p.waitForEvent('download', { timeout: 30000 }),
    p.evaluate(() => { const b = document.getElementById('libExport'); if (b) b.click(); })
  ]);
  const file = '/tmp/round9412-backup.json';
  await download.saveAs(file);
  // a new device: nothing but the settings the app needs to boot
  await p.evaluate(() => { localStorage.clear(); localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true })); });
  await p.reload(); await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 }); await p.waitForTimeout(700);
  await p.locator('#libImportFile').setInputFiles(file);
  await p.waitForTimeout(1200);
  // the import asks before it changes anything; the button it offers is the answer
  const asked = await p.evaluate(() => {
    const bg = document.getElementById('vpAskBg');
    if (!bg) return false;
    const b = Array.from(bg.querySelectorAll('button')).find(x => /import/i.test(x.textContent || ''));
    if (b) { b.click(); return true; }
    return false;
  });
  // a landed import reloads the page, so wait for the app to be ready again rather than reading mid-reload
  await p.waitForTimeout(2500);
  assert.ok(await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 }).then(() => true).catch(() => false),
    'round9412-a-backup-brings-back-the-stores-it-carries: the app finished booting (window.__vpMainOk325) - the state this guard reads below is an '
    + 'unbooted page without it, and an unbooted page can satisfy the assertion for the wrong reason');
  await p.waitForTimeout(800);
  const lib = JSON.parse((await store('vp-library.v1')) || '{}');
  assert.equal((lib.queue || []).length, 1, 'the queue came back (' + JSON.stringify((lib.queue || []).map(x => x.id)) + ')');
  assert.equal((lib.favs || []).length, 1, 'the favourites came back');
  assert.equal((lib.hist || []).length, 1, 'the history came back');
  assert.match((await store('vp-marks.v1')) || '', /A moment/, 'the named moment came back');
  assert.match((await store('vp-chans.v1')) || '', /Carried Channel/, 'the followed channel came back');
  assert.match((await store('vp-vmem.v1')) || '', /"speed":1\.5/, 'the per-video memory came back');
  assert.match((await store('vp-playlists.v1')) || '', /List A/, 'the playlist came back');
  console.log('PASS a backup brings back the library, moments, channels, per-video memory and playlists (' + (asked ? 'after the confirm' : 'without a confirm') + ')');
}).catch(e => { console.error(e); process.exitCode = 1; });
