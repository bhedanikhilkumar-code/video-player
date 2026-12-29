// Run: node tests/round10004-a-searched-playlist-leaves-as-the-whole-playlist.browser.cjs
// Round 10004 (playlists lane): the measurement main asked for - do the .m3u export's sentence and the import's sentence
// agree about a playlist whose card is searched? The library's exports narrow to the search and say so (rounds 9455 and
// 9457: "{n} of {m} videos - your search and filters narrow the file"). The playlist card's exports do not narrow at all:
// they write pl.items, the whole playlist. This test measures that rather than assuming it, on a searched card, and then
// imports the file back to check the import's own count against what the file holds.
const assert = require('node:assert/strict');
const fs = require('node:fs');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  await p.evaluate(() => {
    localStorage.setItem('vp-playlists.v1', JSON.stringify([{ name: 'Study', items: [
      { id: 'aaaaaaaaaa1', title: 'Algebra one' },
      { id: 'bbbbbbbbb01', title: 'Geometry two' },
      { id: 'cccccccccc3', title: 'Algebra three' }
    ] }]));
    localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], favs: [], later: [], hist: [] }));
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
  });
  await boot();
  await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 });

  const msg = () => p.evaluate(() => (document.getElementById('plMsg') || {}).textContent || '');

  // search the playlist card so only one of its three videos shows in the box
  await p.evaluate(async () => {
    const b = Array.prototype.slice.call(document.querySelectorAll('#plList .pl-item button'))
      .filter((x) => /Videos \(/.test((x.textContent || '').trim()))[0];
    if (b) b.click();
    await new Promise((r) => setTimeout(r, 300));
    const box = document.getElementById('plTxtIn305');
    box.value = 'algebra';
    box.dispatchEvent(new Event('input', { bubbles: true }));
    await new Promise((r) => setTimeout(r, 400));
  });
  const shown = await p.evaluate(() => Array.prototype.slice.call(document.querySelectorAll('.plv-box .plv-row'))
    .filter((r) => r.style.display !== 'none')
    .map((r) => (r.querySelector('.plv-title') || {}).textContent));
  assert.deepEqual(shown, ['Algebra one', 'Algebra three'], 'the search narrows the box to two of the three: ' + JSON.stringify(shown));

  // the .m3u export, captured as a real download
  const press = (label) => p.evaluate(async (want) => {
    const li = document.querySelector('#plList .pl-item');
    let chips = Array.prototype.slice.call(li.querySelectorAll('.pl-acts button'));
    if (!chips.some((b) => (b.textContent || '').trim() === want)) {
      const more = chips.filter((b) => /^More/.test((b.textContent || '').trim()))[0];
      if (more) { more.click(); await new Promise((r) => setTimeout(r, 300)); }
      chips = Array.prototype.slice.call(li.querySelectorAll('.pl-acts button'));
    }
    const hit = chips.filter((b) => (b.textContent || '').trim() === want)[0];
    if (!hit) return { found: false, chips: chips.map((b) => (b.textContent || '').trim()) };
    hit.click();
    await new Promise((r) => setTimeout(r, 400));
    return { found: true };
  }, label);

  const [dl] = await Promise.all([p.waitForEvent('download', { timeout: 15000 }), press('Save as .m3u')]);
  const file = await dl.path();
  const text = fs.readFileSync(file, 'utf8');
  const rows = text.split('\n').filter((l) => /^https:\/\//.test(l));
  assert.equal(rows.length, 3, 'the file holds the whole playlist, not the searched view: ' + JSON.stringify(rows));
  const said = await msg();
  assert.match(said, /Playlist saved as an \.m3u file\./, 'the export says what it did: ' + JSON.stringify(said));
  assert.ok(!/narrow/.test(said), 'and does not claim a narrowing it did not do: ' + JSON.stringify(said));

  // now import the same file and read the import's own count against what the file holds
  await p.evaluate(() => {
    const f = new File([window.__m3uText10004], 'study.m3u', { type: 'audio/x-mpegurl' });
    const dt = new DataTransfer();
    dt.items.add(f);
    const input = document.getElementById('plImportFile');
    input.files = dt.files;
    input.dispatchEvent(new Event('change', { bubbles: true }));
  }, await p.evaluate((t) => { window.__m3uText10004 = t; }, text));
  await p.waitForTimeout(1200);
  const afterImport = await msg();
  assert.match(afterImport, /Imported playlist "Study( \(\d+\))?" with 3 videos\./,
    'the import counts the three rows the file holds, so the two sentences agree: ' + JSON.stringify(afterImport));
  console.log('PASS a searched playlist leaves as the whole playlist, and the import agrees');
}).catch((e) => { console.error(e); process.exitCode = 1; });
