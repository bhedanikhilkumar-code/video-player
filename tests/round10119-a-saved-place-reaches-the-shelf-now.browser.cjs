// Round 10119: round 8208 made the Recommended shelf follow the file history in the same session, by telling the shelf
// when a history row is written. The saved place is a different store (vp-lp-pos.v1) written by the player, and it told
// nobody: a file watched in this session showed "Played 1 times" on the shelf and only became "Continue from 0:59" after
// a reload. Measured with a 120-second file: the place was in the store, the shelf said nothing about it until boot.
const assert = require('node:assert/strict');
function wav(seconds) {
  const rate = 8000, frames = rate * seconds, b = Buffer.alloc(44 + frames * 2);
  b.write('RIFF', 0); b.writeUInt32LE(36 + frames * 2, 4); b.write('WAVE', 8);
  b.write('fmt ', 12); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22);
  b.writeUInt32LE(rate, 24); b.writeUInt32LE(rate * 2, 28); b.writeUInt16LE(2, 32); b.writeUInt16LE(16, 34);
  b.write('data', 36); b.writeUInt32LE(frames * 2, 40);
  return b;
}
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await p.evaluate(() => {
    localStorage.clear();
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], favs: [], hist: [], later: [] }));
  });
  await boot();
  await p.locator('#lpFile').setInputFiles({ name: 'long120.wav', mimeType: 'audio/wav', buffer: wav(120) });
  await p.waitForFunction(() => Number.isFinite(document.querySelector('#lpVideo').duration), null, { timeout: 20000 });
  await p.evaluate(() => {
    const v = document.querySelector('#lpVideo');
    v.currentTime = 60;
    v.play().then(() => setTimeout(() => v.pause(), 500)).catch(() => v.pause());
  });
  await p.waitForTimeout(3000);
  const out = await p.evaluate(() => ({
    pos: localStorage.getItem('vp-lp-pos.v1') || '',
    shelf: Array.from(document.querySelectorAll('#lpRecsList505 .pl-item')).map(li => li.textContent.trim().slice(0, 80)),
  }));
  const secs = (function () { try { const m = JSON.parse(out.pos); const k = Object.keys(m)[0]; return k ? (typeof m[k] === 'number' ? m[k] : m[k].t) : 0; } catch (e) { return 0; } })();
  assert.ok(secs > 30, 'the place is stored: ' + out.pos.slice(0, 120));
  assert.ok(out.shelf.some(t => /Continue from/.test(t)), 'and the shelf shows it without a reload: ' + JSON.stringify(out.shelf));
  assert.deepEqual(errors, []);
  console.log('PASS a saved place reaches the shelf in the same session');
}).catch(error => { console.error(error); process.exitCode = 1; });
