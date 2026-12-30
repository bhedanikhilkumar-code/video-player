// Run with: node tests/round12706-lane13-the-lock-screen-card-hears-the-system.test.cjs
//
// Round 12706 (lane 13): the lock-screen card for a local file, and the direction nobody drives - the system telling the app.
//
// Round 12524 measured the card for a YouTube link, which is the app telling the system: the app publishes a title, a
// playing state, a position and five actions. This measures the other direction on a local file, where the card is real
// (a file keeps playing in the background; a link does not). Three readings:
//   1. a playing file's card names the file and reports "playing", with play, pause and the three seeks registered;
//   2. with the document hidden the file keeps playing and its clock advances;
//   3. the system's own pause - the handler the app registered, invoked the way the system invokes it - pauses the file
//      and the card says "paused", and the system's play brings both back.
// Reading 2 is a fact about a hidden document in a headless browser, not about a locked phone: a harness is not a phone,
// and this note does not claim otherwise.
const assert = require('node:assert/strict');
process.chdir(require('node:path').join(__dirname, '..'));

// a thirty-second silent WAV, written here so the guard needs no fixture file and no encoder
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

  await p.locator('#lpFile').setInputFiles({ name: 'fixture-30s.wav', mimeType: 'audio/wav', buffer: wav(30) });
  await p.waitForFunction(() => window.lpVideo && lpVideo.readyState >= 2, null, { timeout: 20000 });
  await p.evaluate(() => { lpVideo.muted = true; return lpVideo.play().catch(() => {}); });
  await p.waitForTimeout(1200);

  const read = () => p.evaluate(() => {
    const v = document.getElementById('lpVideo');
    return {
      state: navigator.mediaSession.playbackState,
      title: navigator.mediaSession.metadata ? navigator.mediaSession.metadata.title : null,
      paused: v ? v.paused : null,
      at: v ? v.currentTime : null,
      handlers: Object.keys(window.__ms.handlers).filter((k) => !!window.__ms.handlers[k])
    };
  });

  const playing = await read();
  assert.equal(playing.title, 'fixture-30s.wav', 'the card names the file that is playing: ' + playing.title);
  assert.equal(playing.state, 'playing', 'and reports it as playing: ' + playing.state);
  assert.deepEqual(playing.handlers.sort(), ['pause', 'play', 'seekbackward', 'seekforward', 'seekto'], 'with the actions a card needs: ' + JSON.stringify(playing.handlers));

  // 2. a hidden document: the file keeps playing. This is a hidden document in a headless browser, not a locked phone.
  await p.evaluate(() => {
    Object.defineProperty(document, 'hidden', { configurable: true, get: () => true });
    Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => 'hidden' });
    document.dispatchEvent(new Event('visibilitychange'));
  });
  await p.waitForTimeout(1200);
  const hidden = await read();
  assert.equal(hidden.paused, false, 'hiding the document does not pause the file');
  assert.ok(hidden.at > playing.at, 'and its clock keeps moving: ' + playing.at + ' -> ' + hidden.at);
  assert.equal(hidden.state, 'playing', 'the card still says playing: ' + hidden.state);

  // 3. the system pauses: invoke the handler the app registered, the way the system invokes it.
  const paused = await p.evaluate(async () => {
    const h = window.__ms.handlers.pause;
    if (!h) return 'no pause handler';
    await h({ action: 'pause' });
    return 'called';
  });
  assert.equal(paused, 'called', 'the app registered a pause handler for the system to call: ' + paused);
  await p.waitForTimeout(800);
  const afterPause = await read();
  assert.equal(afterPause.paused, true, 'the system pause stops the file');
  assert.equal(afterPause.state, 'paused', 'and the card says paused, rather than claiming to play over a stopped file: ' + afterPause.state);

  const resumed = await p.evaluate(async () => {
    const h = window.__ms.handlers.play;
    if (!h) return 'no play handler';
    await h({ action: 'play' });
    return 'called';
  });
  assert.equal(resumed, 'called', 'and a play handler for the system to resume with: ' + resumed);
  await p.waitForTimeout(800);
  const afterPlay = await read();
  assert.equal(afterPlay.paused, false, 'the system play resumes the file');
  assert.equal(afterPlay.state, 'playing', 'and the card follows it back: ' + afterPlay.state);

  assert.deepEqual(thrown, [], 'the page throws nothing through any of this: ' + JSON.stringify(thrown));
  console.log('PASS the local file card reports playing, survives a hidden document, and obeys a pause and a play from the system.');
}).catch((e) => { console.error(e); process.exitCode = 1; });
