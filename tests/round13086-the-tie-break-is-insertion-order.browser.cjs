// Round 13086 (w19): two places with the same stamp - the cap keeps insertion order as the tie-break, measured.
//
// The cap now sorts by the record's own activity stamp, and a stable sort keeps insertion order for equal stamps. That is
// a property of the engine, not of this store, so the tie-break is driven here rather than assumed: two places carry the
// oldest stamp in the store and the one written first is the one that goes.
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
  const cap = await p.evaluate(() => window.__vpRecentMax12836 || 0);
  assert.ok(cap > 3, 'the store has a cap to measure: ' + cap);
  await p.evaluate((a) => {
    const now = Date.now();
    // one short of the cap, with two records sharing the oldest stamp; "first" is written before "second"
    const m = {};
    m['file:tie-first.wav|100|11'] = { t: 20, a: now - 7200000 };
    m['file:tie-second.wav|100|12'] = { t: 20, a: now - 7200000 };
    for (let i = 0; i < a.cap - 3; i++) m['file:fresh' + i + '.wav|100|' + (100 + i)] = { t: 30, a: now - 1000 - i };
    localStorage.setItem('vp-lp-pos.v1', JSON.stringify(m));
  }, { cap });
  await p.reload({ waitUntil: 'domcontentloaded' });
  await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 });
  await p.waitForTimeout(600);
  const open = async (name, lm) => {
    await p.evaluate((a) => {
      const bin = Uint8Array.from(atob(a.b64), (c) => c.charCodeAt(0));
      window.vpOpenFiles([new File([bin], a.name, { type: 'audio/wav', lastModified: a.lm })]);
    }, { b64: B64, name, lm });
    await p.waitForFunction(() => Number.isFinite(document.querySelector('#lpVideo').duration), null, { timeout: 20000 });
    await p.evaluate(() => {
      const v = document.querySelector('#lpVideo');
      v.currentTime = 45;
      return v.play().then(() => new Promise((r) => setTimeout(() => { v.pause(); r(); }, 400))).catch(() => v.pause());
    });
    await p.waitForTimeout(900);
  };
  const keys = () => p.evaluate(() => Object.keys(JSON.parse(localStorage.getItem('vp-lp-pos.v1') || '{}')));
  await open('fresh.wav', 5000);
  await open('fresh2.wav', 6000);
  const after = await keys();
  assert.equal(after.length, cap, 'the store keeps its cap: ' + after.length + ' of ' + cap);
  assert.ok(!after.some((k) => k.indexOf('file:tie-first.wav|') === 0),
    'the earlier-written of two records sharing the oldest stamp is the one that goes: ' + JSON.stringify(after.filter((k) => k.indexOf('file:tie-') === 0)));
  assert.ok(after.some((k) => k.indexOf('file:tie-second.wav|') === 0),
    'and the one written after it stays: ' + JSON.stringify(after.filter((k) => k.indexOf('file:tie-') === 0)));
  assert.deepEqual(errors, []);
  console.log('PASS two places with the same stamp: the earlier-written one goes');
}).catch((e) => { console.error(e); process.exitCode = 1; });
