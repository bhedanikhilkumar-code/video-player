// In an extended M3U the title is everything after the first comma on the #EXTINF line, so a comma inside a
// title is legal - and this app's own reader keeps it (it splits on the first comma only). The three writers
// replaced every comma with a space anyway, so "Item 0, with quotes" left the app as "Item 0  with quotes" and
// came back with the comma gone and a double space in its place. The writers keep the comma now; only line
// breaks, which would break the line itself, become a space.
// Round 9459.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, errors, boot }) => {
  const title = 'Item 0, with "quotes"';
  await p.evaluate((title) => {
    const now = Date.now();
    const row = { id: 'ppppppppp01', title, dur: 600, ts: now };
    localStorage.setItem('vp-playlists.v1', JSON.stringify([{ name: 'Comma list', items: [row, { id: 'ppppppppp02', title: 'Plain', dur: 600, ts: now - 1 }] }]));
    localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], favs: [row], hist: [], later: [] }));
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
  }, title);
  await boot();
  await p.evaluate(() => { const sec = document.getElementById('library'); if (sec && sec.classList.contains('sec-collapsed')) { const t = sec.querySelector('.sec-toggle'); if (t) t.click(); } });
  await p.waitForFunction(() => document.querySelectorAll('#plList > li.pl-item').length === 1, null, { timeout: 30000 });
  await p.evaluate(() => {
    window.__cap9459 = null;
    const orig = URL.createObjectURL.bind(URL);
    URL.createObjectURL = function (blob) { try { blob.text().then(function (t) { window.__cap9459 = t; }); } catch (e) {} return orig(blob); };
  });

  // The playlist's own .m3u keeps the title as written.
  await p.evaluate(() => {
    const row = document.querySelector('#plList > li.pl-item');
    const b = [...row.querySelectorAll('button')].find((x) => (x.textContent || '').trim() === 'Save as .m3u');
    if (!b) throw new Error('no Save as .m3u chip on the playlist row');
    b.click();
  });
  await p.waitForFunction(() => window.__cap9459 !== null, null, { timeout: 20000 });
  const playlistM3u = await p.evaluate(() => window.__cap9459);
  const extinf = String(playlistM3u).split('\n').find((l) => /^#EXTINF/.test(l));
  assert.equal(extinf, '#EXTINF:-1,' + title, 'the title rides the #EXTINF line as written (' + extinf + ')');
  assert.equal(/  with/.test(extinf), false, 'and no double space is left behind');

  // The list cards' .m3u (favourites here) keeps it too.
  await p.evaluate(() => { window.__cap9459 = null; });
  await p.evaluate(() => document.getElementById('favM3uBtn330').click());
  await p.waitForFunction(() => window.__cap9459 !== null, null, { timeout: 20000 });
  const favM3u = await p.evaluate(() => window.__cap9459);
  const favLine = String(favM3u).split('\n').find((l) => /^#EXTINF/.test(l));
  assert.equal(favLine, '#EXTINF:-1,' + title, 'the favourites file keeps it as well (' + favLine + ')');

  // And the app's own reader takes it back with the comma intact.
  await p.evaluate(() => localStorage.setItem('vp-playlists.v1', '[]'));
  await boot();
  await p.setInputFiles('#plImportFile', { name: 'comma.m3u', mimeType: 'audio/x-mpegurl', buffer: Buffer.from(String(playlistM3u), 'utf8') });
  await p.waitForFunction(() => {
    try { return JSON.parse(localStorage.getItem('vp-playlists.v1') || '[]').length === 1; } catch (e) { return false; }
  }, null, { timeout: 30000 });
  const back = await p.evaluate(() => { try { const a = JSON.parse(localStorage.getItem('vp-playlists.v1') || '[]'); return { name: a[0].name, titles: (a[0].items || []).map((x) => x.title) }; } catch (e) { return null; } });
  assert.equal(back.name, 'Comma list', 'the list name comes back (' + back.name + ')');
  assert.equal(back.titles[0], title, 'and the title comes back with its comma (' + back.titles[0] + ')');
  assert.equal(back.titles[1], 'Plain', 'the plain one is untouched (' + back.titles[1] + ')');
});
