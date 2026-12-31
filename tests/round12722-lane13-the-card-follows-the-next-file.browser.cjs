// Run with: node tests/round12722-lane13-the-card-follows-the-next-file.test.cjs
//
// Round 12722 (lane 13): two files, the first one ending. The card must follow the next file rather than keep the name of the one
// that finished - the question nobody would notice until they were driving, because the card would look right until the
// moment it lied.
//
// The end of a short file is quick enough that polling misses it, so the guard records the player's own events and reads the
// card at each one. Measured: the first file plays under its own name; at its end the card says "none" and still names it; and
// the next file loads under its own name with the card playing again.
const assert = require('node:assert/strict');
process.chdir(require('node:path').join(__dirname, '..'));

function wav(seconds, freq) {
  const rate = 8000, ch = 1, bits = 16;
  const data = Buffer.alloc(rate * seconds * 2);
  for (let i = 0; i < rate * seconds; i++) data.writeInt16LE(Math.round(Math.sin(2 * Math.PI * freq * i / rate) * 3000), i * 2);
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
    const s = navigator.mediaSession;
    let st = s.playbackState;
    Object.defineProperty(s, 'playbackState', { configurable: true, get: () => st, set: (v) => { st = v; } });
  });
  await p.setViewportSize({ width: 390, height: 844 });
  await boot();
  await p.waitForTimeout(1200);
  await p.locator('#lpFile').setInputFiles([
    { name: 'first-2s.wav', mimeType: 'audio/wav', buffer: wav(2, 440) },
    { name: 'second-30s.wav', mimeType: 'audio/wav', buffer: wav(30, 660) }
  ]);
  await p.waitForFunction(() => window.lpVideo && lpVideo.readyState >= 2, null, { timeout: 20000 });

  await p.evaluate(() => {
    window.__log = [];
    const v = document.getElementById('lpVideo');
    const note = (what) => window.__log.push({ what, ended: v.ended, paused: v.paused, at: Math.round(v.currentTime * 100) / 100,
      state: navigator.mediaSession.playbackState, title: navigator.mediaSession.metadata ? navigator.mediaSession.metadata.title : null });
    ['playing', 'pause', 'ended', 'emptied', 'loadedmetadata'].forEach((e) => v.addEventListener(e, () => note(e)));
  });
  await p.evaluate(() => { lpVideo.muted = true; return lpVideo.play().catch(() => {}); });
  await p.waitForTimeout(6000);

  const log = await p.evaluate(() => window.__log || []);
  const final = await p.evaluate(() => ({
    title: navigator.mediaSession.metadata ? navigator.mediaSession.metadata.title : null,
    state: navigator.mediaSession.playbackState,
    paused: document.getElementById('lpVideo').paused
  }));

  const first = log.find((e) => e.what === 'playing');
  assert.ok(first, 'premise: the first file started playing');
  assert.equal(first.title, 'first-2s.wav', 'premise: the card named the first file while it played: ' + first.title);

  const atEnd = log.find((e) => e.what === 'ended');
  assert.ok(atEnd, 'premise: the first file reached its end, so the case under test happened at all');
  assert.equal(atEnd.state, 'none', 'at the end the card says none, not paused: ' + atEnd.state);

  const nextLoaded = log.find((e) => e.what === 'loadedmetadata' && e.title === 'second-30s.wav');
  assert.ok(nextLoaded, 'the card named the next file as it loaded: ' + JSON.stringify(log.map((e) => e.what + ':' + e.title)));

  assert.equal(final.title, 'second-30s.wav', 'and it is the next file the card names afterwards, not the one that finished: ' + final.title);
  assert.equal(final.state, 'playing', 'with the card reporting playing again: ' + final.state);
  assert.equal(final.paused, false, 'because the next file really is playing');

  assert.deepEqual(thrown, [], 'the page throws nothing through any of this: ' + JSON.stringify(thrown));
  console.log('PASS the card says none at the end of the first file and follows the next one under its own name.');
}).catch((e) => { console.error(e); process.exitCode = 1; });
