// Typed clip ranges accept every time form vpParseTime reads, but the line
// tokenizer only knew clock and plain numbers: "1m30s - 2m" split into the
// numbers 1, 30, 2 and queued a 0:01 - 0:30 clip instead of 1:30 - 2:00.
const assert = require('node:assert/strict');
function wav(sec, rate = 8000) { const n = sec * rate, b = Buffer.alloc(44 + n * 2); b.write('RIFF', 0); b.writeUInt32LE(36 + n * 2, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22); b.writeUInt32LE(rate, 24); b.writeUInt32LE(rate * 2, 28); b.writeUInt16LE(2, 32); b.writeUInt16LE(16, 34); b.write('data', 36); b.writeUInt32LE(n * 2, 40); for (let i = 0; i < n; i++) b.writeInt16LE(Math.round(3000 * Math.sin(i / 8)), 44 + i * 2); return b; }
require('./round538-harness.cjs')(async ({ p }) => {
  await p.locator('#lpFile').setInputFiles({ name: 'song.wav', mimeType: 'audio/wav', buffer: wav(150) });
  await p.waitForFunction(() => lpVideo.readyState >= 1 && lpVideo.duration > 140);
  await p.evaluate(() => { document.getElementById('clipTypedTa586').value = '1m30s - 2m\n45s - 50s'; });
  await p.evaluate(() => document.getElementById('clipTypedAdd586').click());
  const items = await p.evaluate(() => [...document.querySelectorAll('#clipBatchList585 li span')].map(s => s.textContent));
  assert.equal(items.length, 2, 'both ranges queued: ' + JSON.stringify(items));
  assert.ok(items[0].includes('1:30') && items[0].includes('2:00'), items[0]);
  assert.ok(items[1].includes('0:45') && items[1].includes('0:50'), items[1]);
  console.log('PASS typed clip ranges read h/m/s durations as one time');
}).catch(e => { console.error(e); process.exitCode = 1; });
