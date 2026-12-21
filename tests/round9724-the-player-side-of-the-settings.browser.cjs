// Round 9724 (w2): the embedded player's side of the settings, measured through a fake player.
//
// The harness blocks the request that would create a real player, so everything the app sends to it - the stored
// speed when it is ready, the playback quality a data saver asks for, the caption size, the volume with the ceiling
// applied - has been unmeasurable. tests/fake-player-iframe.cjs serves a page from the player's origin in place of
// the real embed and records the app's outgoing commands. Every assertion below is about a command the app sent and
// the arguments it carried: that is the app's behaviour, which is what this lane owns.
//
// What is out of scope, on purpose: how a real player would respond. The fake reports that it is ready and that it
// started playing, because the app only reaches some of these paths once it believes that; it does not decode, play
// or report time, and no assertion here depends on what a player would do with a command.
const assert = require('node:assert/strict');
const fake = require('./fake-player-iframe.cjs');

require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  const link = 'https://www.youtube.com/watch?v=dQw4w9WgXcQ';

  // Routes belong to the page, not the document, so one install covers every reload below.
  await fake.install(p);

  // Boot with the given prefs, load the link through the real link box, and return the commands the app sent.
  const run = async (prefsPatch, waitMs = 3500) => {
    await p.evaluate((patch) => {
      const prefs = JSON.parse(localStorage.getItem('vp-prefs.v1') || '{}');
      Object.assign(prefs, patch);
      localStorage.setItem('vp-prefs.v1', JSON.stringify(prefs));
    }, prefsPatch);
    await p.reload();
    await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 60000 });
    // Round 13108 (lane 13): commands() answers from a mirror that spans reloads, so each scenario's list began with
    // every earlier boot's commands. A count cannot be taken before the player exists - there is no frame to read, so
    // commands() answers [] and the baseline is zero - so the boundary is a time: this boot started now.
    const since = Date.now();
    await p.evaluate((url) => {
      const i = document.getElementById('linkInput');
      i.value = url;
      i.dispatchEvent(new Event('input', { bubbles: true }));
      document.getElementById('loadBtn').click();
    }, link);
    await p.waitForTimeout(waitMs);
    const all = await fake.commands(p);
    return all.filter((c) => !(typeof c.at === 'number') || c.at >= since);
  };

  const has = (cmds, func, args) => cmds.some((c) => c.func === func && JSON.stringify(c.args) === JSON.stringify(args));

  // 1. the stored speed is pushed to the player when it is ready
  const speedCmds = await run({ speed: 1.5, dataSaver: false });
  assert.ok(has(speedCmds, 'setPlaybackRate', [1.5]), 'the stored speed reaches the player: ' + JSON.stringify(speedCmds));

  // 2. a data saver asks for the lower quality
  const saverCmds = await run({ speed: 1, dataSaver: true });
  assert.ok(has(saverCmds, 'setPlaybackQuality', ['large']), 'data saver sends the lower quality: ' + JSON.stringify(saverCmds));

  // 3. the volume command carries the ceiling, not the slider
  const volCmds = await run({ speed: 1, dataSaver: false, volume: 100, volCeil: 50 });
  assert.ok(has(volCmds, 'setVolume', [50]), 'the volume command carries the capped value: ' + JSON.stringify(volCmds));

  // 4. a caption size change asks the player to change the captions font size
  const capCmds = await run({ speed: 1, dataSaver: false, cc: true, ccSize307: 1 });
  assert.ok(has(capCmds, 'setOption', ['captions', 'fontSize', 2]), 'the caption size reaches the player: ' + JSON.stringify(capCmds));

  // 5. a quality lock asks for the chosen quality, and not when the data saver is on
  const lockCmds = await run({ speed: 1, dataSaver: false, qualityLock: true, quality: 'hd720' });
  assert.ok(has(lockCmds, 'setPlaybackQuality', ['hd720']), 'the quality lock reaches the player: ' + JSON.stringify(lockCmds));
  const lockedSaver = await run({ speed: 1, dataSaver: true, qualityLock: true, quality: 'hd720' });
  assert.ok(!has(lockedSaver, 'setPlaybackQuality', ['hd720']), 'the data saver wins over the quality lock: ' + JSON.stringify(lockedSaver));

  // 6. the per-video volume memory wins over the slider, and it is the remembered value that is sent
  await p.evaluate(() => {
    localStorage.setItem('vp-vmem.v1', JSON.stringify({ dQw4w9WgXcQ: { vol: 30 } }));
  });
  const memCmds = await run({ speed: 1, dataSaver: false, volume: 100, volCeil: 100, pvVol: true });
  assert.ok(has(memCmds, 'setVolume', [30]), 'the remembered volume is what reaches the player: ' + JSON.stringify(memCmds));

  // 7. the per-video quality memory asks the player for its remembered quality
  await p.evaluate(() => {
    localStorage.setItem('vp-vmem.v1', JSON.stringify({ dQw4w9WgXcQ: { qual: 'hd1080' } }));
  });
  const qualMemCmds = await run({ speed: 1, dataSaver: false, pvQual299: true, quality: 'auto' });
  assert.ok(has(qualMemCmds, 'setPlaybackQuality', ['hd1080']), 'the remembered quality reaches the player: ' + JSON.stringify(qualMemCmds));

  assert.deepEqual(errors, []);
}).catch((e) => { console.error(e); process.exitCode = 1; });
