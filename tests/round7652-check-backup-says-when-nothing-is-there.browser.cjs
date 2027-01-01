// Run: node tests/round7652-check-backup-says-when-nothing-is-there.browser.cjs
// Round 7652: an empty file - no lists, no stores, no settings - still closed with "Looks good - Import backup above
// merges it into this device." A backup that carries nothing is the one file the checker should be plain about.
// It says "Nothing in this file to restore." now, and a file with anything in it keeps the old closing.
const assert = require('node:assert/strict'), fs = require('node:fs');
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  const check = async (obj, name) => {
    const f = '/tmp/vp-check-' + name + '-7652.json';
    fs.writeFileSync(f, JSON.stringify(obj));
    await p.setInputFiles('#libCheckFile', f);
    await p.waitForTimeout(600);
    return p.evaluate(() => (document.getElementById('libBackupMsg') || {}).textContent || '');
  };
  await boot();
  const base = { app: 'hd-video-player', version: 2, exportedAt: '2026-12-11T12:00:00.000Z', queue: [], favourites: [], later: [], playlists: [] };
  const empty = await check(Object.assign({}, base, { settings: {} }), 'empty');
  assert.match(empty, /Nothing in this file to restore\./, 'an empty file must say so; it said ' + JSON.stringify(empty));
  assert.ok(!/Looks good/.test(empty), 'and must not reassure; it said ' + JSON.stringify(empty));
  const withNote = await check(Object.assign({}, base, { notes: { dQw4w9WgXcQ: 'a note' }, settings: {} }), 'note');
  assert.match(withNote, /Looks good/, 'a file with something in it keeps the old closing; it said ' + JSON.stringify(withNote));
  assert.ok(!/Nothing in this file/.test(withNote), 'and does not say it is empty; it said ' + JSON.stringify(withNote));
  const settingsOnly = await check(Object.assign({}, base, { settings: { prefs: { statsCompact: true } } }), 'settings');
  assert.match(settingsOnly, /Looks good/, 'a settings-only file still has something to restore; it said ' + JSON.stringify(settingsOnly));
  const noSettings = await check(Object.assign({}, base, { queue: [{ id: 'abcdefghijk', title: 'one' }] }), 'nosettings');
  assert.match(noSettings, /Queue 1/, 'a file with no settings section still lists its queue; it said ' + JSON.stringify(noSettings));
  assert.deepEqual(errors, []);
  console.log('PASS Check backup says when a file has nothing to restore, and stays reassuring when it has');
}).catch(e => { console.error(e); process.exitCode = 1; });
