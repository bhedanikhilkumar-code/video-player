// Round 13085 (w19): the saved-place store's cap drops the oldest place, not the first key.
//
// vp-lp-pos.v1 holds one place per local file, capped at 30, and every record carries {t: seconds, a: activity stamp}.
// The cap trimmed Object.keys(m) from the front - insertion order - so a record whose stamp is newer than its position
// was dropped ahead of records that had not been touched for an hour. Two writer paths produce that divergence: a write
// skipped because the position is not worth keeping, and a write skipped because another tab wrote later.
const assert = require('node:assert/strict');
function wav(seconds) {
  const rate = 8000, frames = rate * seconds, b = Buffer.alloc(44 + frames * 2);
  b.write('RIFF', 0); b.writeUInt32LE(36 + frames * 2, 4); b.write('WAVE', 8);
  b.write('fmt ', 12); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22);
  b.writeUInt32LE(rate, 24); b.writeUInt32LE(rate * 2, 28); b.writeUInt16LE(2, 32); b.writeUInt16LE(16, 34);
  b.write('data', 36); b.writeUInt32LE(frames * 2, 40);
  return b.toString('base64');
}
const B64 = wav(120);
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await p.evaluate(() => {
    localStorage.clear();
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], favs: [], hist: [], later: [] }));
  });
  await boot();
  // the cap is the shelf's own number, read here rather than assumed
  const cap = await p.evaluate(() => window.__vpRecentMax12836 || 0);
  assert.ok(cap > 2, 'the store has a cap to measure: ' + cap);
  await p.evaluate((a) => {
    const now = Date.now();
    // one short of the cap: the first key carries the newest activity, every other was last touched an hour ago
    const m = {};
    m['file:newest.wav|100|1111'] = { t: 60, a: now - 1000 };
    for (let i = 1; i < a.cap - 1; i++) m['file:old' + i + '.wav|100|' + (2000 + i)] = { t: 30, a: now - 3600000 - i * 1000 };
    localStorage.setItem('vp-lp-pos.v1', JSON.stringify(m));
  }, { cap });
  await p.reload({ waitUntil: 'domcontentloaded' });
  await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 });
  await p.waitForTimeout(600);
  const open = async (name, lm, at) => {
    await p.evaluate((a) => {
      const bin = Uint8Array.from(atob(a.b64), (c) => c.charCodeAt(0));
      window.vpOpenFiles([new File([bin], a.name, { type: 'audio/wav', lastModified: a.lm })]);
    }, { b64: B64, name, lm });
    await p.waitForFunction(() => Number.isFinite(document.querySelector('#lpVideo').duration), null, { timeout: 20000 });
    await p.evaluate((t) => {
      const v = document.querySelector('#lpVideo');
      v.currentTime = t;
      return v.play().then(() => new Promise((r) => setTimeout(() => { v.pause(); r(); }, 400))).catch(() => v.pause());
    }, at);
    await p.waitForTimeout(900);
  };
  const keys = () => p.evaluate(() => Object.keys(JSON.parse(localStorage.getItem('vp-lp-pos.v1') || '{}')));
  await open('fresh.wav', 5000, 45);
  await open('fresh2.wav', 6000, 45);
  const after = await keys();
  assert.equal(after.length, cap, 'the store keeps its cap: ' + after.length + ' of ' + cap);
  assert.ok(after.some((k) => k.indexOf('file:newest.wav|') === 0),
    'the cap keeps the place with the newest activity, whatever position its key was written at: ' + JSON.stringify(after.slice(0, 4)));
  assert.ok(!after.some((k) => k.indexOf('file:old' + (cap - 2) + '.wav|') === 0),
    'and it drops the place with the oldest stamp, the one untouched longest: ' + JSON.stringify(after.slice(0, 4)));
  assert.deepEqual(errors, []);
  console.log('PASS the cap drops the oldest place, not the first key');
}).catch((e) => { console.error(e); process.exitCode = 1; });
