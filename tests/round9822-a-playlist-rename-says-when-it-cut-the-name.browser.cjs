// Run: node tests/round9822-a-playlist-rename-says-when-it-cut-the-name.browser.cjs
// Round 9822 (playlists lane): a playlist name is cut to 40 characters on the way in, and the card said only "Renamed."
// - so a pasted 60-character name came back shorter with nothing saying why. Round 7376 fixed exactly this for a video's
// custom name at 120 characters; the playlist rename kept the silence. It says so now, in the same words.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  await p.evaluate(() => {
    localStorage.setItem('vp-playlists.v1', JSON.stringify([{ name: 'Alpha', items: [{ id: 'aaaaaaaaaa1', title: 'One' }] }]));
    localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], favs: [], later: [], hist: [] }));
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
  });
  await boot();
  await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 });

  const msg = () => p.evaluate(() => (document.getElementById('plMsg') || {}).textContent);
  const cardName = () => p.evaluate(() => {
    const n = document.querySelector('#plList .pl-name');
    return n ? n.textContent.trim() : null;
  });
  const rename = async (value) => {
    await p.evaluate(async () => {
      const first = document.querySelector('#plList .pl-item');
      const more = Array.prototype.slice.call(first.querySelectorAll('.pl-acts button'))
        .filter((b) => /^More/.test((b.textContent || '').trim()))[0];
      more.click();
      await new Promise((r) => setTimeout(r, 300));
      const rn = Array.prototype.slice.call(first.querySelectorAll('.pl-acts button'))
        .filter((b) => (b.textContent || '').trim() === 'Rename')[0];
      rn.click();
      await new Promise((r) => setTimeout(r, 400));
    });
    await p.locator('#vpAskBg .vp-ask-in').fill(value);
    await p.evaluate(() => {
      const bg = document.getElementById('vpAskBg');
      Array.prototype.slice.call(bg.querySelectorAll('button')).filter((b) => (b.textContent || '').trim() === 'Save')[0].click();
    });
    await p.waitForTimeout(500);
  };

  // a name longer than the 40 the card keeps
  const long = 'A study playlist for the whole of the winter term and a bit more';
  assert.ok(long.length > 40, 'the name under test is longer than the 40 the card keeps: ' + long.length);
  await rename(long);
  assert.equal(await cardName(), long.slice(0, 40), 'the card keeps the first 40 characters');
  assert.equal(await msg(), 'Renamed. · the name was cut to 40 characters',
    'and says the name was cut, instead of only "Renamed.": ' + JSON.stringify(await msg()));

  // a name that fits says nothing extra
  await rename('Winter term');
  assert.equal(await cardName(), 'Winter term', 'a name that fits is kept whole');
  assert.equal(await msg(), 'Renamed.', 'and the card says only that it was renamed: ' + JSON.stringify(await msg()));
  console.log('PASS a playlist rename says when it cut the name');
}).catch((e) => { console.error(e); process.exitCode = 1; });
