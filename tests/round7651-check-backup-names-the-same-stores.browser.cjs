// Run: node tests/round7651-check-backup-names-the-same-stores.browser.cjs
// Round 7651: "Check backup" named every section the export writes, then stopped at the stores added since - the
// per-video memory, chapters, per-file speed, volume and equalizer, tags, saved searches, the scratch pad, palette
// picks, restore points and the offline inbox. A file holding only those said "Looks good" without naming one of
// them, which is the same half-promise the export and restore lines closed. It names them now.
const assert = require('node:assert/strict'), fs = require('node:fs');
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  const file = {
    app: 'hd-video-player', version: 2, exportedAt: '2026-12-11T12:00:00.000Z',
    queue: [], favourites: [], later: [], playlists: [],
    settings: {
      vmem: { dQw4w9WgXcQ: { speed: 1.5, vol: 40, ts: 1700000000000 } },
      'vp-chapters.v1': { dQw4w9WgXcQ: [{ t: 0, name: 'intro' }] },
      'vp-tags.v1': { dQw4w9WgXcQ: ['music'], '9bZkp7q19f0': ['dance'] },
      'vp-saved-searches.v1': ['live set', 'guitar lesson'],
      'vp-scratch.v1': 'a free note about the day',
      'vp-pal-recent.v1': ['sec:library'],
      'vp-restorepoints.v1': [{ ts: 1700000000000, kind: 'manual', d: { queue: [], favs: [], later: [], playlists: [] } }],
      'vp-offline-links.v1': [{ id: 'bbb00000002', at: 1700000000000 }],
      rawKeys: {
        'vp-lpspeeds.v1': JSON.stringify({ dQw4w9WgXcQ: 1.25, '9bZkp7q19f0': 1.5 }),
        'vp-lpvols.v1': JSON.stringify({ dQw4w9WgXcQ: 60 }),
        'vp-lpeqs.v1': JSON.stringify({ dQw4w9WgXcQ: { bass: 3 } })
      }
    }
  };
  const path = '/tmp/vp-check-7651.json';
  fs.writeFileSync(path, JSON.stringify(file));
  await boot();
  await p.setInputFiles('#libCheckFile', path);
  await p.waitForTimeout(800);
  const said = await p.evaluate(() => (document.getElementById('libBackupMsg') || {}).textContent || '');
  assert.match(said, /Per-file memories 1/, 'the check names the per-video memory; it said ' + JSON.stringify(said));
  assert.match(said, /Chapters 1/, 'and the chapters; it said ' + JSON.stringify(said));
  assert.match(said, /Speed per file 2/, 'and the per-file speeds; it said ' + JSON.stringify(said));
  assert.match(said, /Volume per file 1/, 'and the per-file volume; it said ' + JSON.stringify(said));
  assert.match(said, /Equalizer per file 1/, 'and the per-file equalizer; it said ' + JSON.stringify(said));
  assert.match(said, /Video tags 2/, 'and the tags; it said ' + JSON.stringify(said));
  assert.match(said, /Saved searches 2/, 'and the saved searches; it said ' + JSON.stringify(said));
  assert.match(said, /Scratch pad 1/, 'and the scratch pad; it said ' + JSON.stringify(said));
  assert.match(said, /Palette picks 1/, 'and the palette picks; it said ' + JSON.stringify(said));
  assert.match(said, /Restore points 1/, 'and the restore point; it said ' + JSON.stringify(said));
  assert.match(said, /Links saved while offline 1/, 'and the offline link; it said ' + JSON.stringify(said));
  /* Round 17340 (w13): every assert above read the sentence, and the check was only ever given one file - so a line the app knows by heart
     passed this guard. Measured: with the app printing a fixed sentence for this fixture without reading the file, the guard still passed.
     The counts now have to follow a second file: the tags go from 2 to 3, which a canned line cannot do. (Chapters counts VIDEOS carrying
     chapters, not chapters, so that number does not move for a second video's chapters - measured 1, 1, 1 across three files.) */
  const file2 = JSON.parse(JSON.stringify(file));
  file2.settings['vp-tags.v1'] = { dQw4w9WgXcQ: ['music'], '9bZkp7q19f0': ['dance'], AAAAAAAAAAA: ['talk'] };
  const path2 = '/tmp/vp-check-7651-b.json';
  fs.writeFileSync(path2, JSON.stringify(file2));
  await p.setInputFiles('#libCheckFile', path2);
  await p.waitForTimeout(900);
  const said2 = await p.evaluate(() => (document.getElementById('libBackupMsg') || {}).textContent || '');
  assert.match(said2, /Video tags 3/, 'the counts follow the file it was given, not a line it knows by heart; it said ' + JSON.stringify(said2));
  assert.deepEqual(errors, []);
  console.log('PASS Check backup names the stores the export and restore lines name, and its counts follow the file');
}).catch(e => { console.error(e); process.exitCode = 1; });
