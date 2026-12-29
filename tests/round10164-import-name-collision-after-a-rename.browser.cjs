// Run: node tests/round10164-import-name-collision-after-a-rename.browser.cjs
// Round 10164: measured question, not a fix. A playlist the person renamed by hand, then three imports: one carrying the name it used
// to have, one carrying the name it has now, one carrying a name nobody has. What the person ends up with in each case is the answer -
// a wrong destination would be worse than a wrong sentence, because filing videos into the wrong playlist is the mistake a person
// blames themselves for later. The last block proves the test has teeth: with the name match made case-sensitive, the "renamed" import
// stops being caught and the assertion fails.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
// The fixtures are written by the test, so it carries them with it instead of reading files from a lane's scratch directory.
const fixture = (name, body) => { const p = path.join(os.tmpdir(), 'round10164-' + name + '.json'); fs.writeFileSync(p, JSON.stringify(body)); return p; };
const OLD_NAME = fixture('old', { name: 'Mix', items: [{ id: 'ddddddddddd', title: 'Old name file' }] });
const NEW_NAME = fixture('new', { name: 'Renamed', items: [{ id: 'eeeeeeeeeee', title: 'New name file' }] });
const THIRD = fixture('third', { name: 'Third', items: [{ id: 'fffffffffff', title: 'Neither' }] });
const LOWER = fixture('lower', { name: 'renamed', items: [{ id: '99999999999', title: 'Lower case' }] });
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await p.evaluate(() => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-playlists.v1', JSON.stringify([
      { name: 'Mix', items: [{ id: 'aaaaaaaaaaa', title: 'One' }] },
      { name: 'Second', items: [{ id: 'bbbbbbbbbbb', title: 'Two' }] }
    ]));
    localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], favs: [], later: [], hist: [] }));
  });
  await boot();
  await p.waitForFunction(() => window.__vpMainOk325);
  const lists = () => p.evaluate(() => { try { return (JSON.parse(localStorage.getItem('vp-playlists.v1') || '[]') || []).map(x => x.name + ':' + x.items.map(y => y.id).join(',')); } catch (e) { return ['unreadable']; } });
  const msg = () => p.evaluate(() => (document.getElementById('plMsg') || {}).textContent.trim());

  // Rename Mix by hand, through the card's own Rename chip and the app's own ask box.
  await p.evaluate(() => {
    const b = Array.prototype.slice.call(document.querySelectorAll('#plList button')).filter(x => (x.getAttribute('aria-label') || '').trim() === 'Rename: Mix')[0];
    if (b) b.click();
  });
  await p.waitForSelector('#vpAskBg .vp-ask-in', { timeout: 5000 });
  await p.fill('#vpAskBg .vp-ask-in', 'Renamed');
  await p.evaluate(() => {
    const b = Array.prototype.slice.call(document.querySelectorAll('#vpAskBg .vp-ask-row .chip')).filter(x => /^Save$/i.test((x.textContent || '').trim()))[0];
    if (b) b.click();
  });
  await p.waitForTimeout(700);
  assert.deepEqual(await lists(), ['Renamed:aaaaaaaaaaa', 'Second:bbbbbbbbbbb'], 'the rename lands: ' + JSON.stringify(await lists()));

  const importFile = async (path) => {
    await p.setInputFiles('#plImportFile', path);
    await p.waitForTimeout(900);
  };

  // 1. A file carrying the name it used to have: nobody holds "Mix" now, so it is a new playlist and Renamed keeps its one video.
  await importFile(OLD_NAME);
  assert.deepEqual(await lists(), ['Renamed:aaaaaaaaaaa', 'Second:bbbbbbbbbbb', 'Mix:ddddddddddd'], 'the old name is free, so the import makes a new playlist and touches nothing: ' + JSON.stringify(await lists()));
  assert.match(await msg(), /Imported playlist "Mix" with 1 video\./, 'and it says what it made: ' + JSON.stringify(await msg()));

  // 2. A file carrying the name it has now: it must not overwrite Renamed - a second playlist, and the sentence names it.
  await importFile(NEW_NAME);
  assert.deepEqual(await lists(), ['Renamed:aaaaaaaaaaa', 'Second:bbbbbbbbbbb', 'Mix:ddddddddddd', 'Renamed (2):eeeeeeeeeee'], 'a name that is taken becomes a second playlist, and the renamed one keeps its videos: ' + JSON.stringify(await lists()));
  assert.match(await msg(), /Imported playlist "Renamed \(2\)" with 1 video\./, 'and the sentence names the one it made: ' + JSON.stringify(await msg()));

  // 3. A name nobody has: a new playlist, and nothing else moves.
  await importFile(THIRD);
  assert.deepEqual(await lists(), ['Renamed:aaaaaaaaaaa', 'Second:bbbbbbbbbbb', 'Mix:ddddddddddd', 'Renamed (2):eeeeeeeeeee', 'Third:fffffffffff'], 'a fresh name makes a fresh playlist: ' + JSON.stringify(await lists()));

  // 4. The match is not case-sensitive either: a file named "renamed" must not overwrite "Renamed".
  await importFile(LOWER);
  assert.deepEqual(await lists(), ['Renamed:aaaaaaaaaaa', 'Second:bbbbbbbbbbb', 'Mix:ddddddddddd', 'Renamed (2):eeeeeeeeeee', 'Third:fffffffffff', 'renamed (3):99999999999'],
    'a file name differing only in case still collides, so the renamed playlist keeps its videos: ' + JSON.stringify(await lists()));

  assert.deepEqual(errors, []);
  console.log('PASS an import collides by name into a second playlist and never files into the renamed one');
}).catch(e => { console.error(e); process.exitCode = 1; });
