// Run with: NODE_PATH=<a node_modules with playwright> node tests/round12728-the-automatic-backup-waits-for-saved-videos.browser.cjs
//
// Round 12728 (library lane). The Automatic backup row says: "When the last backup is that old, the app downloads a new
// backup file by itself. It waits until you have saved at least three videos."
//
// Measured on the tip, with a weekly schedule set, no backup ever made and no lists at all: three notes on three videos
// downloaded a backup file by itself, and so did three saved moments. The gate asked bkCount(), which counts a video for
// being in a list, for being in a playlist, and again for having a note or a moment, so the sentence's "saved at least
// three videos" was not what the schedule waited for.
//
// The guard holds both halves. The schedule waits for saved videos: three notes, three moments, and two saved videos with
// a note all wait, while three saved videos still download the file by themselves (the control that the feature still
// works). The reminder card keeps its wider count, because its sentence is about this device holding data at all: with
// three notes and no lists the card is up while no file is downloaded.
const assert = require('node:assert/strict');

require('./round538-harness.cjs')(async ({ p, errors }) => {
  const ids = ['aaaaaaaaaa1', 'aaaaaaaaaa2', 'aaaaaaaaaa3'];
  const downloads = [];
  p.on('download', (d) => downloads.push(d.suggestedFilename()));

  const seed = async (lib, stores) => {
    await p.evaluate(([li, st]) => {
      localStorage.clear();
      localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
      localStorage.setItem('vp-library.v1', JSON.stringify(li));
      localStorage.setItem('vp-playlists.v1', JSON.stringify([]));
      localStorage.setItem('vp-autobk.v1', '7');
      localStorage.removeItem('vp-backup-last.v1');
      Object.keys(st || {}).forEach((k) => localStorage.setItem(k, st[k]));
    }, [lib, stores || {}]);
    await p.reload({ waitUntil: 'load' });
    await p.waitForFunction(() => window.__vpMainOk325 === true, null, { timeout: 60000 });
  };
  const rows = (n) => ids.slice(0, n).map((id, i) => ({ id: id, title: 'Saved ' + (i + 1) }));
  const empty = { queue: [], favs: [], later: [], hist: [] };
  // The schedule checks four seconds after load. Seven seconds is that wait plus room for the file to be offered.
  const run = async (lib, stores) => {
    downloads.length = 0;
    await seed(lib, stores);
    await p.waitForTimeout(7000);
    return downloads.slice();
  };

  // Three notes on three videos saved in no list: the line says it waits, so nothing is downloaded - and the reminder
  // card is up, because this device does hold something worth exporting.
  const notes = { 'vp-notes.v1': JSON.stringify({ [ids[0]]: 'one', [ids[1]]: 'two', [ids[2]]: 'three' }) };
  const withNotes = await run(empty, notes);
  assert.deepEqual(withNotes, [], 'three notes and no saved videos download no backup by itself (' + JSON.stringify(withNotes) + ')');
  const card = await p.evaluate(() => {
    const c = document.getElementById('backupRemind');
    return { shown: !!(c && !c.hidden), text: c ? c.textContent.replace(/\s+/g, ' ').trim() : '' };
  });
  assert.ok(card.shown, 'and the reminder card still speaks for a device whose only data is notes (' + JSON.stringify(card) + ')');
  assert.match(card.text, /Your lists live only in this browser/, 'and it still says why (' + card.text + ')');

  // Three saved moments and nothing in a list: the same wait.
  const moments = { 'vp-marks.v1': JSON.stringify({ [ids[0]]: [{ t: 10, name: '' }], [ids[1]]: [{ t: 20, name: '' }], [ids[2]]: [{ t: 30, name: '' }] }) };
  const withMoments = await run(empty, moments);
  assert.deepEqual(withMoments, [], 'three saved moments and no saved videos download no backup by itself (' + JSON.stringify(withMoments) + ')');

  // Two saved videos and a note: two videos are saved, which is not three.
  const twoAndNote = await run({ queue: rows(2), favs: [], later: [], hist: [] }, { 'vp-notes.v1': JSON.stringify({ [ids[2]]: 'three' }) });
  assert.deepEqual(twoAndNote, [], 'two saved videos and a note are not three saved videos (' + JSON.stringify(twoAndNote) + ')');

  // Three saved videos: the schedule still downloads the file by itself, which is what the line promises it does.
  const three = await run({ queue: rows(3), favs: [], later: [], hist: [] }, {});
  assert.equal(three.length, 1, 'three saved videos still download the backup by themselves (' + JSON.stringify(three) + ')');
  assert.match(String(three[0]), /^video-player-backup-/, 'and the file is this app\'s backup (' + three[0] + ')');
  assert.ok(await p.evaluate(() => Number(localStorage.getItem('vp-backup-last.v1')) > 0), 'and the backup is recorded as made');

  assert.deepEqual(errors, []);
  console.log('round12728: the automatic backup waits for saved videos, and the reminder still speaks for notes');
}).catch((e) => { console.error('FAIL ' + String(e.message || e).split('\n')[0]); process.exit(1); });
