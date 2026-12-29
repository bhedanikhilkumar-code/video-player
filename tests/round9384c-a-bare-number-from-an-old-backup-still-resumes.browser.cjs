// Round 9384c: the upgrade path. Every device in use holds a bare number in vp-lp-pos.v1, written by the code
// before this round. The new entry carries a time, so a bare number must keep working and be treated as older
// than any timed write. Proved through a write path the app owns rather than by writing the store directly: a
// backup file made by the old version is imported with the Library's own importer, which copies each store row
// as it finds it - so the number in the store after the import is the old code's number, not this test's.
const assert = require('node:assert/strict');
// Round 11274 (worker 19): the fixture is built when the box does not have it. Before this, a box whose /tmp had been
// reset failed here with a TimeoutError on readyState - which read as the store never recovering, the opposite of what
// this guard proves. tests/soak-fixture.cjs says why it exists.
const A = require('./soak-fixture.cjs')();
const path = require('node:path');
const { execFileSync } = require('node:child_process');
require('./round538-harness.cjs')(async ({ p, c, boot }) => {
  const ct = () => p.evaluate(() => Number(document.getElementById('lpVideo').currentTime.toFixed(1)));
  const store = () => p.evaluate(() => { try { return JSON.parse(localStorage.getItem('vp-lp-pos.v1') || '{}'); } catch (e) { return {}; } });
  const openOn = async () => { await p.locator('#lpFile').setInputFiles(A); await p.waitForFunction(() => window.lpVideo && lpVideo.readyState >= 2, null, { timeout: 60000 }); await p.waitForTimeout(500); };
  await boot();
  await p.evaluate(() => { localStorage.clear(); localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true })); });
  await p.reload(); await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 }); await p.waitForTimeout(700);
  // the file's real key: name|size|lastModified, read from the app rather than guessed
  await openOn();
  await p.evaluate(() => { lpVideo.currentTime = 12; lpVideo.play().catch(() => {}); });
  await p.waitForTimeout(6000);
  await p.evaluate(() => { try { lpVideo.pause(); } catch (e) {} });
  await p.waitForTimeout(400);
  // both shapes produce the shelf line, so the timed entry is checked first: the shelf is the reader that was
  // broken, and a test that only checked the imported bare number would have proved half of it
  await p.reload(); await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 }); await p.waitForTimeout(900);
  const shelfTimed = await p.evaluate(() => { const l = document.getElementById('lpRecsList505'); return l ? l.textContent : ''; });
  assert.ok(/Continue from/.test(shelfTimed), 'the shelf shows a Continue row for a timed entry (' + shelfTimed.slice(0, 160) + ')');
  const keys = Object.keys(await store());
  assert.equal(keys.length, 1, 'one place is stored for the file opened (' + JSON.stringify(await store()) + ')');
  const key = keys[0];
  // a backup file as the old version wrote it: the same row, a bare number
  const backup = JSON.stringify({ app: 'video-player', settings: { 'vp-lp-pos.v1': { [key]: 42 } } });
  // the page is reloaded first: the open player saves its own place on a timeupdate even while paused, and that
  // write would race the import and hide which path the number came from
  await p.reload(); await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 }); await p.waitForTimeout(700);
  await p.evaluate(() => { localStorage.removeItem('vp-lp-pos.v1'); });
  assert.equal(Object.keys(await store()).length, 0, 'the store is empty before the import');
  const tmp = path.join(require('node:os').tmpdir(), 'round9384c-old-backup.json');
  require('node:fs').writeFileSync(tmp, backup);
  await p.locator('#libImportFile').setInputFiles(tmp);
  await p.waitForTimeout(2500);
  const imported = await store();
  assert.equal(imported[key], 42, 'the old backup put a bare number in the store, through the app\'s own importer (' + JSON.stringify(imported) + ')');
  // and that number still resumes, and still reaches the shelf as a place rather than a broken row
  await p.reload(); await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 }); await p.waitForTimeout(700);
  await openOn();
  const landed = await ct();
  assert.ok(Math.abs(landed - 42) <= 2, 'a bare number still resumes (' + landed + ')');
  const shelf = await p.evaluate(() => { const l = document.getElementById('lpRecsList505'); return l ? l.textContent : ''; });
  assert.ok(/Continue from/.test(shelf), 'the shelf still shows a Continue row for a bare number (' + shelf.slice(0, 160) + ')');
  console.log('PASS an old backup\'s bare number still resumes: landed at ' + landed + ', shelf "' + shelf.trim().slice(0, 60) + '"');
}).catch(e => { console.error(e); process.exitCode = 1; });
