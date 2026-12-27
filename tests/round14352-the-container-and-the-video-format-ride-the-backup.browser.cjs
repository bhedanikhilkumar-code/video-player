// Round 14352 (downloader): the container and the video format ride the backup.
//
// The download card keeps six choices for a person. Five were in VP_RAW_KEYS - the table the backup exports and the restore writes back -
// and two were not: the container a merge lands in (vp-dl-merge) and the video format (vp-dl-vformat). Round 8269's scan named them on
// 2026-12-25: Reset all settings cleared both and no backup carried them, so a restore on a new phone reset them to their defaults while
// the four choices beside them came back.
//
// Two stores stay out on purpose and this guard holds that line too: vp-dl-caps is this device's cap and vp-dl-task.v1 is a download
// running right now. This asks by what the file carries and what the device holds afterwards: seed the choices beside a running task,
// export, read the file, clear the device, import the same file.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  const task = { id: 'running-14352', status: 'running', progress: 40, name: 'a clip' };
  await p.evaluate((t) => {
    localStorage.clear();
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], favs: [], hist: [], later: [] }));
    localStorage.setItem('vp-dl-merge', 'webm');
    localStorage.setItem('vp-dl-vformat', 'mkv');
    localStorage.setItem('vp-dl-caps', '1');
    localStorage.setItem('vp-dl-task.v1', JSON.stringify(t));
  }, task);
  await boot();

  await p.evaluate(() => {
    window.__capR = null;
    const o = URL.createObjectURL.bind(URL);
    URL.createObjectURL = function (b) { try { b.text().then(t => { window.__capR = t; }); } catch (e) {} return o(b); };
  });
  await p.evaluate(() => document.getElementById('libExport').click());
  await p.waitForFunction(() => window.__capR !== null, null, { timeout: 20000 });
  const raw = await p.evaluate(() => window.__capR);
  const j = JSON.parse(raw);
  const rawKeys = (j.settings && j.settings.rawKeys) || {};
  assert.equal(rawKeys['vp-dl-merge'], 'webm', 'the container rides the backup');
  assert.equal(rawKeys['vp-dl-vformat'], 'mkv', 'and so does the video format');
  assert.ok(!raw.includes('vp-dl-caps'), 'this device\'s caption cap is not a setting to carry: ' + raw.indexOf('vp-dl-caps'));
  assert.ok(!raw.includes('vp-dl-task'), 'and a download running right now is work on this device, not data for the next one');

  await p.evaluate(() => { localStorage.removeItem('vp-dl-merge'); localStorage.removeItem('vp-dl-vformat'); });
  await p.evaluate(() => { window.vpConfirm = () => Promise.resolve(true); });
  await p.setInputFiles('#libImportFile', { name: 'backup.json', mimeType: 'application/json', buffer: Buffer.from(raw, 'utf8') });
  await p.waitForTimeout(3500);
  const back = await p.evaluate(() => ({
    merge: localStorage.getItem('vp-dl-merge'),
    vformat: localStorage.getItem('vp-dl-vformat'),
  }));
  assert.equal(back.merge, 'webm', 'the container is back after a restore on a cleared device, not its default');
  assert.equal(back.vformat, 'mkv', 'and so is the video format');
  assert.deepEqual(errors, []);
  console.log('PASS the container and the video format ride the backup and come back after a restore');
}).catch(error => { console.error(error); process.exitCode = 1; });
