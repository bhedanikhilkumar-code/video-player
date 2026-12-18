// Round 9461 (w2): the backup was only ever checked by reading its key lists, never by exporting a file and
// importing it again. This drives the real buttons and asks two questions.
//
// 1. A round trip: twelve stores set to valid values, Export backup, Reset to default, Import backup, and
//    every store back with the value it had.
// 2. Coverage, and drift: every store in the app's own raw-key map is set to a value its own validator
//    accepts, exported once, and required to be in the file. A store whose value can drift outside its
//    validator stops riding the backup with no sign anywhere - this makes that a red instead of a quiet hole.
const assert = require('node:assert/strict');
const fs = require('node:fs');

const ROUND_TRIP = {
  'vp-laterlen.v1': '10', 'vp-fadein.v1': '2', 'vp-fadeout.v1': '2', 'vp-sleep-fade.v1': '1',
  'vp-focus.v1': '{"auto":true}', 'vp-autobk.v1': '7', 'vp-music-mode.v1': '1', 'vp-mini-side.v1': 'left',
  'vp-stillwatch.v1': '3', 'vp-rewback.v1': '10', 'vp-cvd.v1': 'pro-1', 'vp-sublook.v1': 'w-glass',
};
// A value each raw store's own validator accepts. Tried in order; the first one that passes is used.
const SAMPLES = ['["dQw4w9WgXcQ"]', '0', '1', '2', '3', '5', '7', '10', '30', '60', '90', '128', '192', '320',
  'new', 'az', 'rate', 'short', 'long', 'recent', 'off', 'pro-1', 'w-glass', 'y-solid', 'c-clear',
  'left', 'right', 'br', 'std', 'all', 'thirds', '[]', '{}', '{"a":1}',
  // the page backdrop is a data URL and its validator wants 100 base64 characters at least
  'data:image/png;base64,' + 'A'.repeat(120)];

require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  const exportFile = async (name) => {
    const [dl] = await Promise.all([p.waitForEvent('download', { timeout: 20000 }), p.click('#libExport')]);
    const path = '/tmp/' + name;
    await dl.saveAs(path);
    return JSON.parse(fs.readFileSync(path, 'utf8'));
  };

  await boot();

  // 1. The round trip.
  await p.evaluate((vals) => { Object.keys(vals).forEach((k) => localStorage.setItem(k, vals[k])); }, ROUND_TRIP);
  const made = await exportFile('round9461-backup.json');
  assert.ok(made && made.settings, 'the export is a backup this app can read');

  await p.evaluate(() => { const b = document.getElementById('resetAllBtn'); b.scrollIntoView(); b.click(); });
  await p.waitForTimeout(600);
  await p.evaluate(() => { const bg = document.getElementById('vpAskBg'); const btns = bg.querySelectorAll('button'); btns[btns.length - 1].click(); });
  await p.waitForTimeout(1500);
  await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 60000 });
  await p.waitForTimeout(600);
  const cleared = await p.evaluate((ks) => ks.filter((k) => localStorage.getItem(k) !== null), Object.keys(ROUND_TRIP));
  assert.deepEqual(cleared, [], 'the reset cleared the stores before the import (' + cleared.join(', ') + ')');

  await p.setInputFiles('#libImportFile', { name: 'round9461-backup.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(made), 'utf8') });
  await p.waitForTimeout(2500);
  const back = await p.evaluate((vals) => { const o = {}; Object.keys(vals).forEach((k) => { o[k] = localStorage.getItem(k); }); return o; }, ROUND_TRIP);
  Object.keys(ROUND_TRIP).forEach((k) => {
    assert.equal(back[k], ROUND_TRIP[k], k + ' comes back from the backup (' + back[k] + ')');
  });

  // 2. Every store in the app's own raw-key map, set to a value its validator accepts, must be in the file.
  const samples = await p.evaluate((cands) => {
    const map = window.__vpRawKeys9461;
    if (!map) return null;
    const out = {}, unmatched = [];
    Object.keys(map).forEach((k) => {
      const pick = cands.find((c) => { try { return map[k].test(c); } catch (e) { return false; } });
      if (pick === undefined) { unmatched.push(k); return; }
      out[k] = pick;
      try { localStorage.setItem(k, pick); } catch (e) {}
    });
    return { out: out, unmatched: unmatched, count: Object.keys(map).length };
  }, SAMPLES);
  assert.ok(samples, 'the app exposes its raw-key map');
  assert.deepEqual(samples.unmatched, [], 'every raw store has a sample value its own validator accepts - add one for: ' + samples.unmatched.join(', '));
  assert.ok(samples.count >= 20, 'the map still holds the stores it held before (' + samples.count + ')');

  const withRaw = await exportFile('round9461-raw.json');
  const raw = (withRaw.settings && withRaw.settings.rawKeys) || {};
  const missing = Object.keys(samples.out).filter((k) => raw[k] !== samples.out[k]);
  assert.deepEqual(missing, [], 'every raw store rides the backup with the value it holds - missing: ' + missing.join(', '));

  assert.deepEqual(errors, []);
  console.log('PASS the backup round trip returns twelve stores, and all ' + samples.count + ' raw stores ride the file');
}).catch((e) => { console.error(e); process.exitCode = 1; });
