// Round 9548 (w2): the two sheet keys that only send commands are measurable now, and both work.
//
// The stub answered the app but never heard it, so M (mute) and N (next in queue) could not be measured: the mute chip
// only moves when the embed reports muted back, and the next video only shows up when the frame loads the new id. The
// embed frame is cross-origin, so its postMessage cannot be patched from the page - but the frame element's own
// contentWindow getter can be shadowed, and every command the app posts then lands in a list the test can read.
//
// Measured: M posts {"event":"command","func":"mute"} and the chip turns into "🔇 Unmute" once the embed reports it;
// N loads the queued video's id into the frame. Both rows in the shortcut sheet are honest.
const assert = require('node:assert/strict');
const { stubYouTube, recordCommands } = require('./youtube-stub-9332.cjs');

require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await boot();
  await p.evaluate(() => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
  });
  await boot();
  await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 });
  await p.evaluate(() => {
    document.getElementById('linkInput').value = 'https://www.youtube.com/watch?v=dQw4w9WgXcQ';
    document.getElementById('loadBtn').click();
  });
  await stubYouTube(p, { duration: 200, currentTime: 0, videoId: 'dQw4w9WgXcQ', title: 'Stub' });
  await recordCommands(p);
  await p.waitForTimeout(500);

  const cmds = () => p.evaluate(() => window.__vpStubCmds534 || []);
  const press = (key, code) => p.evaluate(([k, c]) => {
    document.body.dispatchEvent(new KeyboardEvent('keydown', { key: k, code: c, bubbles: true, cancelable: true }));
  }, [key, code]);
  const src = () => p.evaluate(() => (document.querySelector('iframe[src*="youtube"]') || {}).src || '');
  const chip = () => p.evaluate(() => (document.getElementById('muteBtn') || {}).textContent || '');

  // M sends the embed the mute command.
  assert.equal(await chip(), '🔊 Mute', 'the chip starts on Mute');
  await press('m', 'KeyM');
  await p.waitForTimeout(400);
  const sent = await cmds();
  assert.ok(sent.some((c) => c && c.event === 'command' && c.func === 'mute'), 'M sends the mute command: ' + JSON.stringify(sent));

  // And the chip follows what the embed reports back.
  await p.evaluate(() => window.__vpStubReply534({ event: 'infoDelivery', info: { currentTime: 0, duration: 200, playerState: 1, muted: true } }));
  await p.waitForTimeout(500);
  assert.equal(await chip(), '🔇 Unmute', 'the chip turns into Unmute when the embed says it is muted');

  // N loads the queued video into the frame.
  await p.evaluate(() => { document.getElementById('linkInput').value = 'https://www.youtube.com/watch?v=aaaaaaaaaaa'; document.getElementById('queueBtn').click(); });
  await p.waitForTimeout(500);
  assert.match(await src(), /dQw4w9WgXcQ/, 'the frame is still on the first video');
  await press('n', 'KeyN');
  await p.waitForTimeout(1200);
  assert.match(await src(), /aaaaaaaaaaa/, 'N loads the queued video into the frame (' + (await src()) + ')');

  assert.deepEqual(errors, []);
  console.log('PASS the mute and next keys reach the player, and the chip follows what it reports');
}).catch((e) => { console.error(e); process.exitCode = 1; });
