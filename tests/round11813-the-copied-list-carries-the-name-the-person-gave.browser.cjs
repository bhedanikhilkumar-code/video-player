// Run: node tests/round11813-the-copied-list-carries-the-name-the-person-gave.browser.cjs
//
// Round 11813 (playlists lane): the playlist card's Copy list chip puts numbered titles and links on the clipboard, and it
// builds them from x.title - the title the video was saved with - while the card, the row and every label show the name
// the person gave it. The text export, the JSON export and the .m3u export all ask customName480 now (rounds 10093, 11791,
// 11800); the clipboard was the fourth place on this card that names a video, and it was the last one still wrong.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await p.evaluate(() => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true, customNames480: { aaaaaaaaaaa: 'My own name' } }));
    localStorage.setItem('vp-playlists.v1', JSON.stringify([{ name: 'Seed', items: [{ id: 'aaaaaaaaaaa', title: 'Old title' }] }]));
    localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], favs: [], later: [], hist: [] }));
  });
  await boot();
  await p.waitForFunction(() => window.__vpMainOk325);

  // The chip copies through navigator.clipboard when it can; hold the text there instead of letting the browser take it.
  await p.evaluate(() => {
    window.__copied = null;
    const stub = { writeText: function (t) { window.__copied = t; return Promise.resolve(); } };
    try { Object.defineProperty(navigator, 'clipboard', { value: stub, configurable: true }); } catch (e) { navigator.clipboard = stub; }
  });

  const pressed = await p.evaluate(async () => {
    const li = document.querySelector('#plList .pl-item');
    let chips = Array.prototype.slice.call(li.querySelectorAll('.pl-acts button'));
    const want = 'Copy list';
    if (!chips.some(b => (b.textContent || '').trim() === want)) {
      const more = chips.filter(b => /^More/.test((b.textContent || '').trim()))[0];
      if (more) { more.click(); await new Promise(r => setTimeout(r, 300)); }
      chips = Array.prototype.slice.call(li.querySelectorAll('.pl-acts button'));
    }
    const hit = chips.filter(b => (b.textContent || '').trim() === want)[0];
    if (!hit) return 'no chip: ' + chips.map(b => (b.textContent || '').trim()).join(',');
    hit.click(); return 'clicked';
  });
  assert.equal(pressed, 'clicked', 'the Copy list chip is on the card: ' + pressed);
  for (let i = 0; i < 30 && !(await p.evaluate(() => window.__copied)); i++) await p.waitForTimeout(100);
  const copied = await p.evaluate(() => window.__copied);
  assert.ok(copied, 'the chip put something on the clipboard');
  const line = copied.split('\n')[0];
  assert.equal(line, '1. My own name',
    'the copied line names the video the way the card does, not the title it was saved with: ' + JSON.stringify(line));
  assert.equal(copied.indexOf('Old title'), -1, 'and the replaced name is nowhere in what was copied');

  assert.deepEqual(errors, []);
  console.log('PASS the copied playlist list carries the name the person gave the video');
}).catch(e => { console.error(e); process.exitCode = 1; });
