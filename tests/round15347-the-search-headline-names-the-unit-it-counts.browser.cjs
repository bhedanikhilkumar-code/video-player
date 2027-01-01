// Round 15347: the search headline counted videos and never said so, so "Showing 3 of 5" sat over five rows.
//
// Measured on the base with a queue of two, two favourites and one Watch later row, all but two matching "mango":
// before the press "Showing 3 of 5" over three rows; after "Queue matches" the queue grows to four rows and the
// screen draws five matching rows while the sentence still reads "Showing 3 of 5" - true of videos (the queue got
// the two videos already on the screen as favourites and Watch later), never said, and the parts beside it
// ("Queue 3 · Watch later 1 · Favourites 1") count rows. Round 9872 made the headline count videos; it has to name
// the unit, or the number reads as a row count and looks wrong.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  const vid = (pre, i) => (pre + i.toString(36) + 'abcdefghijklmnop').slice(0, 11);
  const seed = (lib) => p.evaluate((lib) => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-lang-offer.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-library.v1', JSON.stringify(lib));
  }, lib);
  const screen = () => p.evaluate(() => {
    const lists = ['#queueList', '#favList', '#laterList', '#histList'];
    const drawn = Array.from(document.querySelectorAll(lists.map((s) => s + ' li.lib-item').join(','))).filter((li) => {
      const r = li.getBoundingClientRect(); return r.width > 0 && r.height > 0;
    });
    const ids = {};
    drawn.forEach((li) => { const v = li.getAttribute('data-vid'); if (v) ids[v] = 1; });
    const msg = ((document.querySelector('#libSearchMsg') || {}).innerText || '').replace(/\s+/g, ' ').trim();
    const m = /^Showing (\d+) of (\d+) (videos?)\b/.exec(msg);
    const parts = {};
    (msg.match(/([A-Z][a-z]+(?: [a-z]+)?) (\d+)/g) || []).forEach((x) => {
      const mm = /^([A-Z][a-z]+(?: [a-z]+)?) (\d+)$/.exec(x);
      if (mm && /Queue|Favourites|Watch later|History|Playlists|Archived/.test(mm[1])) parts[mm[1]] = Number(mm[2]);
    });
    return {
      msg,
      unit: m ? m[3] : null,
      shown: m ? Number(m[1]) : null,
      total: m ? Number(m[2]) : null,
      drawnRows: drawn.length,
      drawnVideos: Object.keys(ids).length,
      partsSum: Object.values(parts).reduce((a, b) => a + b, 0),
      parts,
    };
  });
  const type = async (word) => {
    await p.evaluate((w) => { const b = document.querySelector('#libSearch'); b.value = w; b.dispatchEvent(new Event('input', { bubbles: true })); }, word);
    await p.waitForTimeout(1300);
    return screen();
  };
  const check = (s, why) => {
    assert.ok(s.unit, 'the sentence names the unit it counts (' + why + '): ' + JSON.stringify(s.msg));
    assert.equal(s.shown, s.drawnVideos, 'the first number is the videos the screen draws (' + why + '): ' + JSON.stringify(s));
    assert.equal(s.partsSum, s.drawnRows, 'the parts add up to the rows the screen draws (' + why + '): ' + JSON.stringify(s));
  };

  await seed({
    queue: [{ id: vid('q', 1), title: 'Queue alpha', dur: 600 }, { id: vid('q', 2), title: 'Queue mango', dur: 600 }],
    favs: [{ id: vid('f', 1), title: 'Fav mango', dur: 600 }, { id: vid('f', 2), title: 'Fav alpha', dur: 600 }],
    later: [{ id: vid('l', 1), title: 'Later mango', dur: 600 }],
    hist: [], playlists: [],
  });
  await boot();
  await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 });
  await p.waitForTimeout(900);
  await p.evaluate(() => { try { window.vpExpandSection('library'); } catch (e) {} });
  await p.waitForTimeout(300);

  const a = await type('mango');
  console.log('A before the press: ' + JSON.stringify(a));
  assert.equal(a.drawnRows, 3, 'the word draws the three rows that match it: ' + JSON.stringify(a));
  assert.equal(a.drawnVideos, 3, 'and they are three videos: ' + JSON.stringify(a));
  check(a, 'before the press');

  const pressed = await p.evaluate(() => {
    const b = Array.from(document.querySelectorAll('button')).find((x) => /^Queue matches/.test((x.innerText || '').trim()));
    if (!b) return false;
    b.click();
    return true;
  });
  assert.equal(pressed, true, 'the library offers a "Queue matches" button while a word is in the search box');

  const b0 = await screen();
  console.log('B at 0 s: ' + JSON.stringify(b0));
  assert.equal(b0.drawnRows, 5, 'the press puts the two other matches in the queue, so five rows match the word: ' + JSON.stringify(b0));
  assert.equal(b0.drawnVideos, 3, 'and those five rows are the same three videos: ' + JSON.stringify(b0));
  check(b0, 'at 0 s');

  await p.waitForTimeout(2000);
  const b2 = await screen();
  console.log('C at 2 s: ' + JSON.stringify(b2));
  check(b2, 'at 2 s');
  await p.waitForTimeout(2500);
  const b45 = await screen();
  console.log('D at 4.5 s: ' + JSON.stringify(b45));
  check(b45, 'at 4.5 s');

  // The singular: one video in the whole library, and the sentence says "video".
  await seed({ queue: [{ id: vid('s', 1), title: 'Solo mango', dur: 600 }], favs: [], later: [], hist: [], playlists: [] });
  await boot();
  await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 });
  await p.waitForTimeout(900);
  await p.evaluate(() => { try { window.vpExpandSection('library'); } catch (e) {} });
  const one = await type('mango');
  console.log('E one video: ' + JSON.stringify(one));
  assert.equal(one.msg.indexOf('Showing 1 of 1 video'), 0, 'one video reads "Showing 1 of 1 video": ' + JSON.stringify(one.msg));
  assert.equal(one.msg.indexOf('videos'), -1, 'and not the plural: ' + JSON.stringify(one.msg));
});
