// Run with: node tests/round12532-lane13-the-mini-player-follows-the-queue.browser.cjs
//
// Round 12532 (lane 13): the mini player names the item it is playing, offers the one after it, and follows the queue when
// the person presses next there.
//
// The mini player is the in-app bar that stays while the page is scrolled - not the operating system's floating window.
// Those are two different surfaces and this round's note says so, because a measurement that does not say which one it took
// answers about the wrong one: with a local file floated for real, advancing the queue closes the floating window (that is
// round 11753's rule, measured again on the queue path), while this bar keeps running and has to name the new item.
//
// Measured at the tip, two rows queued and a link playing: the bar reads "Queue one" with "Next: Queue two", and one press
// on #miniNext leaves it reading "Queue two" with no next line, the lock-screen card following to "Queue two".
const assert = require('node:assert/strict');
process.chdir(require('node:path').join(__dirname, '..'));

const fake = require('./fake-player-iframe.cjs');

require('./round538-harness.cjs')(async ({ p, boot }) => {
  await p.addInitScript(() => {
    localStorage.setItem('vp-library.v1', JSON.stringify({
      queue: [{ id: 'dQw4w9WgXcQ', title: 'Queue one' }, { id: 'aaaaaaaaaaa', title: 'Queue two' }],
      favs: [], later: [], hist: []
    }));
  });
  await p.setViewportSize({ width: 390, height: 844 });
  await boot();
  await p.waitForTimeout(1200);
  await fake.install(p);
  await p.evaluate(() => {
    const inp = document.querySelector('#url, #linkInput, input[type="url"]');
    inp.value = 'https://www.youtube.com/watch?v=dQw4w9WgXcQ';
    inp.dispatchEvent(new Event('input', { bubbles: true }));
  });
  await p.locator('#loadBtn, #load, button:has-text("Load video")').first().click();
  await p.waitForFunction(() => [...document.querySelectorAll('iframe')].some((f) => /youtube/.test(f.src)), null, { timeout: 30000 });
  assert.ok(await fake.waitForCommand(p, 'setVolume', 15000), 'the app is talking to the player');

  await p.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
  await p.waitForTimeout(1500);

  const read = () => p.evaluate(() => {
    const up = document.getElementById('miniUpNext');
    return {
      mini: document.getElementById('playerDock').classList.contains('is-mini'),
      title: (document.getElementById('miniTitle') || {}).textContent,
      up: up ? (up.hidden ? '' : up.textContent) : '(no up-next button)',
      card: navigator.mediaSession.metadata && navigator.mediaSession.metadata.title,
      next: !!document.getElementById('miniNext')
    };
  });

  const before = await read();
  assert.equal(before.mini, true, 'premise: the bar is docked as the mini player');
  assert.equal(before.title, 'Queue one', 'the bar names what is playing: ' + before.title);
  assert.equal(before.up, 'Next: Queue two', 'and offers the one after it: ' + before.up);
  assert.equal(before.next, true, 'and has its skip control (#miniNext - there is no #miniNextB)');

  await p.evaluate(() => document.getElementById('miniNext').click());
  await p.waitForTimeout(3500);
  const after = await read();
  assert.equal(after.title, 'Queue two', 'one press moves the bar to the next item: ' + after.title);
  assert.equal(after.up, '', 'with nothing left to offer after the last row: ' + after.up);
  assert.equal(after.card, 'Queue two', 'and the lock-screen card follows the same item: ' + after.card);

  console.log('PASS the mini player names the item, offers the next one, and follows the queue on a press there.');
}).catch((e) => { console.error(e); process.exitCode = 1; });
