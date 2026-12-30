// Run: node tests/round12733-every-playlists-export-names-the-video-the-same-way.browser.cjs
// Round 12733 (playlists lane): one playlist exported on its own names a video the way the person named it (rounds 10093,
// 11791, 11800, 11813 closed the text, JSON, .m3u and clipboard paths one by one), but the two chips that export EVERY
// playlist still build their rows from x.title - the title the video was saved with. So the same video leaves the app
// under two different names depending on which chip was pressed, and one of them is a name the app never shows.
const assert = require('node:assert/strict');
const fs = require('node:fs');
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

  // The clipboard chips write through navigator.clipboard; hold the text instead of letting the browser take it.
  await p.evaluate(() => {
    window.__copied = null;
    const stub = { writeText: function (t) { window.__copied = t; return Promise.resolve(); } };
    try { Object.defineProperty(navigator, 'clipboard', { value: stub, configurable: true }); } catch (e) { navigator.clipboard = stub; }
  });

  const downloadFrom = async (click) => {
    const [dl] = await Promise.all([p.waitForEvent('download', { timeout: 20000 }), click()]);
    return fs.readFileSync(await dl.path(), 'utf8');
  };

  // 1. One playlist on its own: the name the person gave the video.
  const one = await downloadFrom(() => p.evaluate(async () => {
    const li = document.querySelector('#plList .pl-item');
    let chips = Array.prototype.slice.call(li.querySelectorAll('.pl-acts button'));
    const want = 'Save as text file';
    if (!chips.some((b) => (b.textContent || '').trim() === want)) {
      const more = chips.filter((b) => /^More/.test((b.textContent || '').trim()))[0];
      if (more) { more.click(); await new Promise((r) => setTimeout(r, 300)); }
      chips = Array.prototype.slice.call(li.querySelectorAll('.pl-acts button'));
    }
    const hit = chips.filter((b) => (b.textContent || '').trim() === want)[0];
    if (!hit) throw new Error('no chip: ' + chips.map((b) => (b.textContent || '').trim()).join(','));
    hit.click();
  }));
  assert.match(one, /My own name/, 'one playlist exported on its own carries the name the person gave: ' + JSON.stringify(one));

  // 2. Every playlist at once: the same video, the same name.
  const all = await downloadFrom(() => p.click('#plAllTxtBtn'));
  assert.match(all, /My own name/, 'every playlist exported together carries the same name: ' + JSON.stringify(all));
  assert.doesNotMatch(all, /Old title/, 'and not the title the video was saved with: ' + JSON.stringify(all));

  // 3. The clipboard chip that exports every playlist, the same way.
  await p.evaluate(() => { const b = document.getElementById('plAllCopyBtn'); if (b) b.click(); });
  for (let i = 0; i < 30 && !(await p.evaluate(() => window.__copied)); i++) await p.waitForTimeout(100);
  const copied = await p.evaluate(() => window.__copied);
  assert.ok(copied, 'the copy-all chip put something on the clipboard');
  assert.match(copied, /My own name/, 'every playlist copied together carries the same name: ' + JSON.stringify(copied));
  assert.doesNotMatch(copied, /Old title/, 'and not the saved title: ' + JSON.stringify(copied));
  assert.deepEqual(errors, []);
  console.log('PASS every playlists export names the video the same way');
}).catch(error => { console.error(error); process.exitCode = 1; });
