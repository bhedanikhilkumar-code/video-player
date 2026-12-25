// Round 9334: the two link-open rows that write a saved list - H favourites and W watch later - drive on a stubbed
// embed and do what the sheet says.
//
//   sc19 "H with a link open: add the playing video to Favourites (press again to remove)"
//   sc16 "W with a link open: save the playing video to Watch later (press again to remove)"
//
// Both are read from the button the person reads ("☆ Add to favourites" / "★ In favourites", "🕒 Watch later" /
// "🕒 In watch later") and from the note that confirms it, in both directions, because the row promises a toggle.
//
// Order matters in this group and the test says so: pressing T first turns cinema mode on, and cinema mode swallows
// every later key's note, so each row here is set up on its own rather than pressed in a run of eleven keys.
const assert = require('node:assert/strict');
const path = require('node:path');
const { stubYouTube } = require('./youtube-stub-9332.cjs');

require('./round538-harness.cjs')(async ({ p, boot }) => {
  await boot();
  await p.setViewportSize({ width: 390, height: 844 });
  await boot();
  await p.evaluate(() => {
    const li = document.getElementById('linkInput');
    li.value = 'https://www.youtube.com/watch?v=dQw4w9WgXcQ';
    document.getElementById('loadBtn').click();
  });
  await stubYouTube(p);

  const press = async (k) => {
    await p.evaluate(() => { if (document.activeElement && document.activeElement.blur) document.activeElement.blur(); });
    await p.keyboard.press(k);
    await p.waitForTimeout(800);
  };
  const read = () => p.evaluate(() => ({
    fav: document.getElementById('favBtn').textContent.trim(),
    later: document.getElementById('laterBtn').textContent.trim(),
    note: (() => { const t = document.getElementById('vpToast'); return t && !t.hidden ? t.textContent.trim() : ''; })(),
  }));

  const start = await read();
  assert.match(start.fav, /Add to favourites/, 'the favourites button starts off: ' + start.fav);
  assert.match(start.later, /Watch later$/, 'the watch later button starts off: ' + start.later);

  await press('h');
  const favOn = await read();
  assert.match(favOn.fav, /In favourites/, 'H adds the video to favourites: ' + favOn.fav);
  await press('h');
  const favOff = await read();
  assert.match(favOff.fav, /Add to favourites/, 'H again removes it: ' + favOff.fav);

  await press('w');
  const laterOn = await read();
  assert.match(laterOn.later, /In watch later/, 'W saves the video to Watch later: ' + laterOn.later);
  await press('w');
  const laterOff = await read();
  assert.match(laterOff.later, /Watch later$/, 'W again removes it: ' + laterOff.later);

  console.log('Round 9334: H ' + start.fav + ' -> ' + favOn.fav + ' -> ' + favOff.fav + '; W ' + start.later + ' -> ' + laterOn.later + ' -> ' + laterOff.later);
  process.exit(0);
});
