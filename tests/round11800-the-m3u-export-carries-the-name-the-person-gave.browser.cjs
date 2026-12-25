// Run: node tests/round11800-the-m3u-export-carries-the-name-the-person-gave.browser.cjs
//
// Round 11800 (playlists lane): the playlist's three export chips write files out of one row, and each one names the videos
// it writes. The text export asks customName480 (round 10093) and the JSON export asks it now too (round 11791), but the
// .m3u chip still writes x.title into its #EXTINF lines - so a playlist exported for VLC, Kodi or YouTube Music carries
// the names the person replaced, in the one format other players read.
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

  await p.evaluate(() => {
    window.__capM3u = null;
    const orig = HTMLAnchorElement.prototype.click;
    HTMLAnchorElement.prototype.click = function () {
      if (!this.download) return orig.call(this);
      const href = this.href;
      fetch(href).then(r => r.text()).then(t => { window.__capM3u = t; }).catch(() => {});
    };
  });
  const pressed = await p.evaluate(async () => {
    const li = document.querySelector('#plList .pl-item');
    let chips = Array.prototype.slice.call(li.querySelectorAll('.pl-acts button'));
    const want = 'Save as .m3u';
    if (!chips.some(b => (b.textContent || '').trim() === want)) {
      const more = chips.filter(b => /^More/.test((b.textContent || '').trim()))[0];
      if (more) { more.click(); await new Promise(r => setTimeout(r, 300)); }
      chips = Array.prototype.slice.call(li.querySelectorAll('.pl-acts button'));
    }
    const hit = chips.filter(b => (b.textContent || '').trim() === want)[0];
    if (!hit) return 'no chip: ' + chips.map(b => (b.textContent || '').trim()).join(',');
    hit.click(); return 'clicked';
  });
  assert.equal(pressed, 'clicked', 'the Save as .m3u chip is on the card: ' + pressed);
  for (let i = 0; i < 40 && !(await p.evaluate(() => window.__capM3u)); i++) await p.waitForTimeout(100);
  const raw = await p.evaluate(() => window.__capM3u);
  assert.ok(raw, 'the chip downloaded a file');
  assert.match(raw, /^#EXTM3U/m, 'the file is an extended m3u: ' + JSON.stringify(raw.slice(0, 60)));
  assert.match(raw, /#PLAYLIST:Seed/, 'and names the playlist');
  const extinf = raw.split('\n').filter(l => /^#EXTINF:/.test(l))[0] || '';
  assert.equal(extinf, '#EXTINF:-1,My own name',
    'the title line carries the name the person gave the video, not the one they replaced: ' + JSON.stringify(extinf));
  assert.equal(raw.indexOf('Old title'), -1, 'and the replaced name is nowhere in the file');

  assert.deepEqual(errors, []);
  console.log('PASS the .m3u export carries the name the person gave the video');
}).catch(e => { console.error(e); process.exitCode = 1; });
