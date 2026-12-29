// Round 9356: "Guest session is on: history and stats pause (like Private viewing) and your lists stay hidden until you
// end it. Reloading the page also ends it."
//
// Four claims, each read where a person meets it: the switch and its pressed state, the hint that says what is happening,
// the lists going out of sight, a video opened while it is on leaving no history row, and a reload ending the session.
const assert = require('node:assert/strict');
const { stubYouTube } = require('./youtube-stub-9332.cjs');

require('./round538-harness.cjs')(async ({ p, boot }) => {
  await boot();
  await p.setViewportSize({ width: 390, height: 844 });
  await boot();
  const load = async (id) => {
    await p.evaluate((id) => {
      const li = document.getElementById('linkInput');
      li.value = 'https://www.youtube.com/watch?v=' + id;
      document.getElementById('loadBtn').click();
    }, id);
    await stubYouTube(p, { videoId: id });
    await p.waitForTimeout(900);
  };
  const state = () => p.evaluate(() => {
    const g = document.getElementById('guestBtn339');
    const hint = document.getElementById('guestHint339');
    const fav = document.getElementById('lhFavs');
    const lib = JSON.parse(localStorage.getItem('vp-library.v1') || '{}');
    return {
      pressed: g.getAttribute('aria-pressed'),
      hint: hint.hidden ? '' : hint.textContent.replace(/\s+/g, ' ').trim(),
      listsVisible: fav ? fav.offsetParent !== null : null,
      hist: (lib.hist || []).length,
    };
  });

  await load('dQw4w9WgXcQ');
  const before = await state();
  assert.equal(before.pressed, 'false', 'the session starts off');
  assert.equal(before.listsVisible, true, 'the lists are on the page');
  assert.ok(before.hist >= 1, 'and the opened video is in the history (' + before.hist + ')');

  await p.evaluate(() => document.getElementById('guestBtn339').click());
  await p.waitForTimeout(700);
  const on = await state();
  assert.equal(on.pressed, 'true', 'the switch says it is on');
  assert.match(on.hint, /lists stay hidden/i, 'and the hint says what that means: ' + on.hint);
  assert.equal(on.listsVisible, false, 'the lists go out of sight');

  await load('aaaaaaaaaaa');
  const during = await state();
  assert.equal(during.hist, on.hist, 'a video opened during the session adds no history row (' + on.hist + ' -> ' + during.hist + ')');

  await boot();
  await p.waitForTimeout(700);
  const after = await state();
  assert.equal(after.pressed, 'false', 'a reload ends the session');
  assert.equal(after.listsVisible, true, 'and the lists are back');

  await load('bbbbbbbbbbb');
  const later = await state();
  assert.ok(later.hist > during.hist, 'after it ends, an opened video is recorded again (' + during.hist + ' -> ' + later.hist + ')');

  console.log('Round 9356: guest session hid the lists, kept the history at ' + during.hist + ' while a video was opened, and a reload ended it - after which the history grew to ' + later.hist);
  process.exit(0);
});
