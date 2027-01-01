// Round 17280 (w9-notes): the moments text file carries every moment, under the video it belongs to.
//
// The chip's toast says how many moments went into the file (round 16772); nothing pinned what the file itself
// carries. A person opens it in a notes app, so the file is the artefact: the video's name, the link back, and one
// line per moment in the order they happen, with the name where the moment has one.
const assert = require('node:assert/strict');
const fs = require('node:fs');
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  const ID = 'dQw4w9WgXcQ';
  await p.evaluate((ID) => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [{ id: ID, title: 'fixture video' }], favs: [], later: [], hist: [], playlists: [] }));
    // saved out of order on purpose: the file sorts by time
    localStorage.setItem('vp-marks.v1', JSON.stringify({ [ID]: [{ t: 72, name: 'third one' }, { t: 5 }, { t: 40, name: 'the middle' }] }));
  }, ID);
  await boot();
  await p.waitForSelector('#queueList .lib-open', { timeout: 20000 });
  await p.evaluate(() => { const r = document.querySelector('#queueList .lib-open'); if (r) r.click(); });
  await p.waitForTimeout(1500);
  const [download] = await Promise.all([
    p.waitForEvent('download', { timeout: 20000 }),
    p.evaluate(() => { const b = document.getElementById('markTxtBtn'); if (!b) throw new Error('no text-file chip'); b.click(); })
  ]);
  const tmp = '/tmp/w9-moments-file-' + process.pid + '.txt';
  await download.saveAs(tmp);
  const text = fs.readFileSync(tmp, 'utf8');
  try { fs.unlinkSync(tmp); } catch (e) {}
  const lines = text.split('\n').map(l => l.trim()).filter(Boolean);
  assert.equal(lines[0], 'fixture video', 'the file names the video first: ' + JSON.stringify(lines.slice(0, 4)));
  assert.equal(lines[1], 'https://youtu.be/' + ID, 'the file carries the link back: ' + JSON.stringify(lines.slice(0, 4)));
  const momentLines = lines.slice(2);
  assert.deepEqual(momentLines, ['0:05', '0:40 the middle', '1:12 third one'], 'every moment, in the order they happen, with the name where there is one: ' + JSON.stringify(momentLines));
  assert.doesNotMatch(text, /undefined|null|NaN/, 'no row prints a missing value: ' + JSON.stringify(text));
  assert.deepEqual(errors, []);
  console.log('PASS the moments text file carries every moment under the video it belongs to');
}).catch(e => { console.error('FAIL', e && e.message); process.exit(1); });
