// Typed clip ranges with a numbered-list prefix ("1. 0:02 - 0:04") took the list
// number as the range start: the first two numbers on the line won, so range one
// silently became 0:01 - 0:02. A leading "1." / "2)" marker is not a time; skip it.
const assert = require('node:assert/strict');
function wav(sec, rate = 8000) { const n = sec * rate, b = Buffer.alloc(44 + n * 2); b.write('RIFF', 0); b.writeUInt32LE(36 + n * 2, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22); b.writeUInt32LE(rate, 24); b.writeUInt32LE(rate * 2, 28); b.writeUInt16LE(2, 32); b.writeUInt16LE(16, 34); b.write('data', 36); b.writeUInt32LE(n * 2, 40); for (let i = 0; i < n; i++) b.writeInt16LE(Math.round(3000 * Math.sin(i / 8)), 44 + i * 2); return b; }
require('./round538-harness.cjs')(async ({ p }) => {
  await p.locator('#lpFile').setInputFiles({ name: 'song.wav', mimeType: 'audio/wav', buffer: wav(30) });
  await p.waitForFunction(() => lpVideo.readyState >= 1 && lpVideo.duration > 20);
  await p.evaluate(() => { document.getElementById('clipTypedTa586').value = '1. 0:02 - 0:04\n2) 0:06 - 0:08'; });
  await p.evaluate(() => document.getElementById('clipTypedAdd586').click());
  const items = await p.evaluate(() => [...document.querySelectorAll('#clipBatchList585 li span')].map(s => s.textContent));
  assert.equal(items.length, 2, 'both ranges queued: ' + JSON.stringify(items));
  assert.ok(items[0].includes('0:02') && items[0].includes('0:04'), items[0]);
  assert.ok(items[1].includes('0:06') && items[1].includes('0:08'), items[1]);
  console.log('PASS numbered typed ranges clip the marked times, not the list numbers');
}).catch(e => { console.error(e); process.exitCode = 1; });
