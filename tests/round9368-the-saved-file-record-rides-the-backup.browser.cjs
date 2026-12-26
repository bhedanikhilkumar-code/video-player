// Round 9368: the record of written .srt files rides the backup, so a file saved on one device is recognised on the next.
//
// Round 9366 recognises a .srt the app wrote by a content hash kept on the device. A backup restored on a new phone
// carried every other per-file memory - the subtitle timing stores included - but not that record, so the file would be
// shifted a second time there with nothing on screen saying why. The record now rides the backup and is merged on
// import. This drives the whole trip: save a shifted .srt, export, wipe the record the way a new device would have it,
// import, then load the same file. One context, because the backup round trip is what is under test here; round 9346
// covers storage crossing two real browsers.
const assert = require('node:assert/strict');
const fs = require('node:fs');

require('./round538-harness.cjs')(async ({ p, boot }) => {
  await p.setViewportSize({ width: 390, height: 844 });
  await p.setInputFiles('#lpFile', __dirname + '/round9218-thirty-seconds.mp4');
  await p.waitForTimeout(1200);
  await p.setInputFiles('#subFile314', __dirname + '/f6-sync.vtt');
  await p.waitForTimeout(1200);

  for (let i = 0; i < 3; i++) { await p.click('#lpSubPlus05'); await p.waitForTimeout(150); }
  const [srtDl] = await Promise.all([p.waitForEvent('download', { timeout: 10000 }), p.evaluate(() => document.getElementById('subSaveBtn316').click())]);
  const srt = fs.readFileSync(await srtDl.path(), 'utf8');
  assert.match(srt, /00:00:02,000 --> 00:00:03,000/, 'the saved .srt carries +1.5 s: ' + JSON.stringify(srt.slice(0, 60)));
  await p.waitForTimeout(900);

  const [bkDl] = await Promise.all([p.waitForEvent('download', { timeout: 15000 }), p.evaluate(() => document.getElementById('libExport').click())]);
  const backup = JSON.parse(fs.readFileSync(await bkDl.path(), 'utf8'));
  const rec = backup.settings && backup.settings['vp-srtwritten.v1'];
  assert.ok(rec && typeof rec === 'object', 'the backup carries the record of written .srt files (' + Object.keys(backup.settings || {}).filter((k) => /srtwritten/.test(k)).join(',') + ')');
  const recKeys = Object.keys(rec);
  assert.equal(recKeys.length, 1, 'with the one file that was written (' + recKeys.length + ')');
  assert.match(recKeys[0], /^[0-9a-f]{64}$/, 'keyed by its content hash: ' + recKeys[0].slice(0, 12) + '...');
  assert.equal(rec[recKeys[0]], 1.5, 'and the shift it was written at (' + rec[recKeys[0]] + ')');

  // The state a new device is in: every other memory arrived with the backup, this one did not exist yet.
  await p.evaluate(() => localStorage.removeItem('vp-srtwritten.v1'));
  await boot();
  await p.setInputFiles('#libImportFile', { name: 'backup.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(backup), 'utf8') });
  await p.waitForTimeout(2500);
  await boot();
  const restored = await p.evaluate(() => Object.keys(JSON.parse(localStorage.getItem('vp-srtwritten.v1') || '{}')).length);
  assert.equal(restored, 1, 'the import put the record back on the device (' + restored + ' records)');

  await p.setInputFiles('#lpFile', __dirname + '/round9218-thirty-seconds.mp4');
  await p.waitForTimeout(1200);
  await p.setInputFiles('#subFile314', { name: srtDl.suggestedFilename(), mimeType: 'application/x-subrip', buffer: Buffer.from(srt, 'utf8') });
  await p.waitForTimeout(1800);
  const back = await p.evaluate(() => ({
    vtt: window.__vpSubVtt314 ? window.__vpSubVtt314() : '',
    note: (document.getElementById('subMsg314') || {}).textContent || '',
  }));
  const cue = (back.vtt.match(/(\d\d:\d\d:\d\d\.\d\d\d) --> /) || [])[1];
  assert.equal(cue, '00:00:02.000', 'the file saved on the other device comes in at its own timing (' + cue + ')');
  assert.match(back.note, /already carries the timing saved in it/i, 'and the row says why the shift is at zero: ' + back.note);

  console.log('Round 9368: backup carried the record, import restored it, the .srt came in at ' + cue + '. Row: "' + back.note.trim() + '"');
  process.exit(0);
});
