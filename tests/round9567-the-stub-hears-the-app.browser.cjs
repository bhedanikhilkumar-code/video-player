// Round 9567 (w2): the stub hears the app, so the keys that only send commands can be measured without hand-crafting
// the embed's reply first.
//
// Round 9548 proved M and N work by replying to the embed by hand inside the test. That made the stub a recorder and
// left every future round to rewrite the same infoDelivery, and it left the second video unanswered: the frame is on
// whatever id the app loaded into it, so a stub that keeps reporting the first id cannot say whether the app believed
// the next video. recordCommands(p, {echo:true}) keeps the embed's state and answers, and answerFrame(p, ...) answers
// for the video the frame is actually on, with the length given for it.
const assert = require('node:assert/strict');
const { stubYouTube, recordCommands, answerFrame } = require('./youtube-stub-9332.cjs');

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
  await recordCommands(p, { echo: true, duration: 200 });
  await p.waitForTimeout(400);

  const press = (key, code) => p.evaluate(([k, c]) => {
    document.body.dispatchEvent(new KeyboardEvent('keydown', { key: k, code: c, bubbles: true, cancelable: true }));
  }, [key, code]);
  const chip = () => p.evaluate(() => (document.getElementById('muteBtn') || {}).textContent || '');
  const cmds = () => p.evaluate(() => window.__vpStubCmds534 || []);

  // M mutes, and the chip follows the embed's own answer - no reply written by this test.
  assert.equal(await chip(), '🔊 Mute');
  await press('m', 'KeyM');
  await p.waitForTimeout(600);
  assert.ok((await cmds()).some((c) => c && c.func === 'mute'), 'M sends the mute command');
  assert.equal(await chip(), '🔇 Unmute', 'the chip follows the embed after M');

  // And M again unmutes, so the echo is a state and not a one-way flag.
  await press('m', 'KeyM');
  await p.waitForTimeout(600);
  assert.ok((await cmds()).some((c) => c && c.func === 'unMute'), 'M again sends unmute');
  assert.equal(await chip(), '🔊 Mute', 'the chip follows the embed back');

  // A second video, loaded by N, is answered by the stub for the id the frame is actually on.
  await p.evaluate(() => {
    document.getElementById('linkInput').value = 'https://www.youtube.com/watch?v=aaaaaaaaaaa';
    document.getElementById('queueBtn').click();
  });
  await p.waitForTimeout(400);
  await press('n', 'KeyN');
  await p.waitForTimeout(1200);
  const answered = await answerFrame(p, { duration: 321, title: 'Second stub' });
  assert.equal(answered, 'aaaaaaaaaaa', 'the stub answers for the video the frame is on');
  const shown = await p.evaluate(() => {
    const t = document.getElementById('timeLabel');
    return t ? t.textContent.replace(/\s+/g, ' ').trim() : '';
  });
  assert.match(shown, /\/ 5:21$/, 'the app takes the answered length of the second video, got "' + shown + '"');

  assert.deepEqual(errors, []);
  console.log('PASS the stub echoes the embed state and answers for the video the frame is on');
}).catch((e) => { console.error(e); process.exitCode = 1; });
