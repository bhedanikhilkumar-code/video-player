// Round 13090 (w3-storage): the most-watched store rides the backup.
//
// vp-hot288.v1 holds the most-watched moments for the files a person plays, and it rode no backup: the export carried 63
// named keys plus vp-lploops.v1 and VP_RAW_KEYS, and the heat store was in none of them. A restore on a new phone kept the
// history, the saved places, the chapters and the practice loops, and silently lost the heat for every file - a loss that
// looks like a fresh install, which is why nobody reported it. Round 7459 fixed exactly this for vp-lploops.v1 and stated
// the rule: a store carrying per-file memories goes into the backup with the others, cleaned first.
//
// This guard asks by what the file carries and what the device holds after a restore: seed two files' heat, export, read the
// backup, clear the device, import the same backup, and the same two records with the same buckets are there.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  const heat = {};
  for (let i = 1; i <= 2; i++) {
    const b = [];
    for (let j = 0; j < 60; j++) b.push(j === i ? 3 : 0);
    heat['file' + i + '.webm|' + (1000 + i)] = { b };
  }
  const names = Object.keys(heat).sort();

  await p.evaluate((h) => {
    localStorage.clear();
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], favs: [], hist: [], later: [] }));
    localStorage.setItem('vp-hot288.v1', JSON.stringify(h));
  }, heat);
  await boot();

  await p.evaluate(() => {
    window.__capR = null;
    const o = URL.createObjectURL.bind(URL);
    URL.createObjectURL = function (b) { try { b.text().then(t => { window.__capR = t; }); } catch (e) {} return o(b); };
  });
  await p.evaluate(() => document.getElementById('libExport').click());
  await p.waitForFunction(() => window.__capR !== null, null, { timeout: 20000 });
  const j = JSON.parse(await p.evaluate(() => window.__capR));
  const exported = j.settings && j.settings['vp-hot288.v1'];
  assert.ok(exported && typeof exported === 'object' && !Array.isArray(exported),
    'the backup carries the most-watched store (settings keys mentioning hot: '
    + Object.keys(j.settings || {}).filter(k => k.indexOf('hot') >= 0).join(', ') + ')');
  assert.deepEqual(Object.keys(exported).sort(), names, 'both files ride the backup');
  assert.deepEqual(exported[names[0]].b, heat[names[0]].b, 'and the buckets ride unchanged');

  await p.evaluate(() => localStorage.removeItem('vp-hot288.v1'));
  await p.evaluate(() => { window.vpConfirm = () => Promise.resolve(true); });
  await p.setInputFiles('#libImportFile', { name: 'backup.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(j), 'utf8') });
  await p.waitForTimeout(3500);
  const back = await p.evaluate(() => { try { return JSON.parse(localStorage.getItem('vp-hot288.v1') || 'null'); } catch (e) { return null; } });
  assert.ok(back && typeof back === 'object', 'the store is back after a restore on a cleared device');
  assert.deepEqual(Object.keys(back).sort(), names, 'the same two files came back');
  assert.deepEqual(back[names[0]].b, heat[names[0]].b, 'with the same buckets, so the strip draws the same picture');
  assert.deepEqual(errors, []);
  console.log('PASS the most-watched store rides the backup and comes back the same after a restore on a cleared device');
}).catch(error => { console.error(error); process.exitCode = 1; });
