// Run: node tests/round9828-an-export-that-cannot-start-is-not-called-saved.browser.cjs
// Round 9828 (playlists lane): Export hands a blob to the browser and says "Playlist saved as a file." - but unlike the
// .txt and .m3u chips beside it, it has no try/catch at all. When the download cannot start (the anchor's click throws,
// which is what a blocked or sandboxed download looks like from here), the handler dies with an uncaught error and the
// card says nothing: the same "tap and nothing answers" shape round 9827 fixed one store over. Measured by making the
// anchor's click throw, which is the last thing that happens before a download would start.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  await p.evaluate(() => {
    localStorage.setItem('vp-playlists.v1', JSON.stringify([{ name: 'Study', items: [
      { id: 'aaaaaaaaaa1', title: 'Long one' },
      { id: 'bbbbbbbbb01', title: 'Short one' }
    ] }]));
    localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], favs: [], later: [], hist: [] }));
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
  });
  await boot();
  await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 });

  const msg = () => p.evaluate(() => (document.getElementById('plMsg') || {}).textContent || '');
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
    await new Promise((r) => setTimeout(r, 500));
    return { found: true };
  }, label);

  const errors = [];
  p.on('pageerror', (e) => errors.push(String(e.message).slice(0, 120)));

  // the anchor's click is the last step before a download starts; make it throw, which is a download that never began
  await p.evaluate(() => {
    window.__realClick9828 = HTMLAnchorElement.prototype.click;
    HTMLAnchorElement.prototype.click = function () { throw new Error('download blocked'); };
  });

  const exp = await press('Export');
  assert.equal(exp.found, true, 'the Export chip is on the card: ' + JSON.stringify(exp.chips));
  const said = await msg();
  assert.ok(!/saved as a file/i.test(said), 'a download that never started is not called saved: ' + JSON.stringify(said));
  assert.match(said, /Could not save the file\. Try again\./, 'and the card answers with the app\'s own sentence: ' + JSON.stringify(said));

  // the two chips beside it already answer the same way - the fix is the app's own shape, not a new one
  const txt = await press('Save as text file');
  assert.equal(txt.found, true, 'the Save as text file chip is on the card: ' + JSON.stringify(txt.chips));
  // Round 11792 (playlists lane): this pinned "Could not copy. Try again." for a chip that saves a file - a copy that never
  // happened. Both chips beside Export say the save sentence now, which is what this guard's own comment claimed they did.
  assert.match(await msg(), /Could not save the file\. Try again\./, 'the text file chip answers a failed download as a save: ' + JSON.stringify(await msg()));
  const m3u = await press('Save as .m3u');
  assert.equal(m3u.found, true, 'the Save as .m3u chip is on the card: ' + JSON.stringify(m3u.chips));
  assert.match(await msg(), /Could not save the file\. Try again\./, 'the .m3u chip answers a failed download as a save: ' + JSON.stringify(await msg()));

  // with the anchor working again the export speaks, so the guard refuses the failure and not the chip
  await p.evaluate(() => { HTMLAnchorElement.prototype.click = window.__realClick9828; });
  await press('Export');
  assert.match(await msg(), /Playlist saved as a file\./, 'with the download able to start the export speaks: ' + JSON.stringify(await msg()));
  assert.deepEqual(errors, [], 'and no uncaught error came out of the chip: ' + JSON.stringify(errors));
  console.log('PASS an export that cannot start is not called saved');
}).catch((e) => { console.error(e); process.exitCode = 1; });
