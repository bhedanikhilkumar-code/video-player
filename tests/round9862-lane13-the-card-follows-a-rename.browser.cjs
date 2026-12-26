// Run with: node tests/round9862-lane13-the-card-follows-a-rename.browser.cjs
//
// Round 9862 (lane 13): the lock-screen card follows the name the app gives a video.
//
// Renaming the video that is playing changes what the app calls it - the info card's title and the list rows - and the
// media-session card kept the old title. Measured before this round: the info card read "My Renamed Video" while
// navigator.mediaSession.metadata.title still read "Stub video", so the notification and the lock screen named a video
// that no longer exists under that name. The card is the one surface no reader looks at from inside the app, so it
// goes stale silently.
//
// The stub player mounts the player without YouTube; what is measured is the app's own card, not YouTube's behaviour.
const assert = require('node:assert/strict');
const stub = require('./yt-stub9886.cjs');

require('./round538-harness.cjs')(async ({ p, c, boot, errors }) => {
  await boot();
  const card = () => p.evaluate(() => {
    const m = navigator.mediaSession.metadata;
    return m ? m.title : null;
  });
  const infoTitle = () => p.evaluate(() => (document.getElementById('infoTitle') || {}).textContent);

  await stub.mount(p, c, 'dQw4w9WgXcQ');
  await p.waitForTimeout(3000);
  assert.equal(await card(), 'Stub video', 'the card names the video before it is renamed');

  // rename it the way a person does: the info card's pencil, a name, Save
  await p.evaluate(() => document.getElementById('infoRenameBtn481').click());
  await p.waitForFunction(() => document.getElementById('vpAskBg'), null, { timeout: 8000 });
  await p.evaluate(() => {
    const i = document.querySelector('#vpAskBg input');
    i.value = 'My Renamed Video';
    i.dispatchEvent(new Event('input', { bubbles: true }));
  });
  await p.evaluate(() => {
    const bs = [...document.querySelectorAll('#vpAskBg button')];
    bs[bs.length - 1].click();
  });
  await p.waitForTimeout(1500);

  assert.equal(await infoTitle(), 'My Renamed Video', 'the app calls the video by its new name');
  assert.equal(await card(), 'My Renamed Video',
    'so the lock-screen card names it that too (card was: ' + (await card()) + ')');

  assert.deepEqual(errors, []);
  console.log('PASS the card follows a rename: the info card and the media-session title both read "My Renamed Video" ' +
    'after a rename of the playing video.');
}).catch((e) => { console.error(e); process.exitCode = 1; });
