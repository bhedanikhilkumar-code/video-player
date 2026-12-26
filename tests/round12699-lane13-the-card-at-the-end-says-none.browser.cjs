// Run with: node tests/round12699-lane13-the-card-at-the-end-says-none.test.cjs
//
// Round 12699 (lane 13): the card when the file ends. "Ended" is a third state that neither "playing" nor "paused" covers, and a
// card that keeps saying "paused" over a finished file is a false claim of the same class as the others in this seam.
//
// Three readings on a two-second file written inside the test: while it plays the card says "playing"; when it ends the card
// says "none" - not "paused" - and keeps the file's name; and the system's play, invoked the way the system invokes it,
// starts the file again from the beginning and the card follows it back to "playing".
const assert = require('node:assert/strict');
process.chdir(require('node:path').join(__dirname, '..'));

function wav(seconds) {
  const rate = 8000, ch = 1, bits = 16;
  const data = Buffer.alloc(rate * seconds * 2);
  const h = Buffer.alloc(44);
  h.write('RIFF', 0); h.writeUInt32LE(36 + data.length, 4); h.write('WAVE', 8); h.write('fmt ', 12);
  h.writeUInt32LE(16, 16); h.writeUInt16LE(1, 20); h.writeUInt16LE(ch, 22); h.writeUInt32LE(rate, 24);
  h.writeUInt32LE(rate * ch * bits / 8, 28); h.writeUInt16LE(ch * bits / 8, 32); h.writeUInt16LE(bits, 34);
  h.write('data', 36); h.writeUInt32LE(data.length, 40);
  return Buffer.concat([h, data]);
}

require('./round538-harness.cjs')(async ({ p, boot }) => {
  const thrown = [];
  p.on('pageerror', (e) => thrown.push(String(e.message).split('\n')[0].slice(0, 160)));
  await p.addInitScript(() => {
    window.__ms = { states: [], handlers: {} };
    const s = navigator.mediaSession;
    const orig = s.setActionHandler.bind(s);
    s.setActionHandler = (a, h) => { window.__ms.handlers[a] = h; return orig(a, h); };
    let st = s.playbackState;
    Object.defineProperty(s, 'playbackState', { configurable: true, get: () => st, set: (v) => { st = v; window.__ms.states.push(v); } });
  });
  await p.setViewportSize({ width: 390, height: 844 });
  await boot();
  await p.waitForTimeout(1200);
  await p.locator('#lpFile').setInputFiles({ name: 'fixture-2s.wav', mimeType: 'audio/wav', buffer: wav(2) });
  await p.waitForFunction(() => window.lpVideo && lpVideo.readyState >= 2, null, { timeout: 20000 });
  await p.evaluate(() => { lpVideo.muted = true; return lpVideo.play().catch(() => {}); });
  await p.waitForTimeout(1000);

  const read = () => p.evaluate(() => {
    const v = document.getElementById('lpVideo');
    return {
      state: navigator.mediaSession.playbackState,
      title: navigator.mediaSession.metadata ? navigator.mediaSession.metadata.title : null,
      ended: v ? v.ended : null,
      at: v ? v.currentTime : null
    };
  });

  const playing = await read();
  assert.equal(playing.state, 'playing', 'premise: the file is playing: ' + playing.state);

  await p.waitForFunction(() => window.lpVideo && lpVideo.ended === true, null, { timeout: 20000 });
  await p.waitForTimeout(900);
  const ended = await read();
  assert.equal(ended.ended, true, 'premise: the file really reached its end');
  assert.equal(ended.state, 'none', 'a finished file reports "none", not "paused", which would say it is waiting to be resumed: ' + ended.state);
  assert.equal(ended.title, 'fixture-2s.wav', 'and the card still names the file that just finished: ' + ended.title);

  const resumed = await p.evaluate(async () => {
    const h = window.__ms.handlers.play;
    if (!h) return 'no play handler';
    await h({ action: 'play' });
    return 'called';
  });
  assert.equal(resumed, 'called', 'the card offers play over a finished file: ' + resumed);
  await p.waitForTimeout(1000);
  const replay = await read();
  assert.equal(replay.state, 'playing', 'and playing from the end reports playing again: ' + replay.state);
  assert.equal(replay.ended, false, 'the file restarted rather than sitting at its end');
  assert.ok(replay.at < 1.5, 'from the beginning, not from where it stopped: ' + replay.at);

  assert.deepEqual(thrown, [], 'the page throws nothing through any of this: ' + JSON.stringify(thrown));
  console.log('PASS the card says none at the end, keeps the name, and the system play starts the file again.');
}).catch((e) => { console.error(e); process.exitCode = 1; });
