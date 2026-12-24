// S is documented as "with a link open: save this moment", and the sentence for the case where there is
// nothing to save from already existed in the handler but could never be shown - the key is answered inside
// the player branches, and with nothing open every branch returns first. Measured before choosing the words:
// with a local file open S toggles Shuffle, a different real action, so that state must not be told to load a
// video. This listener speaks only when nothing at all is open.
// Round 8417.
const assert = require('node:assert/strict');
function wav(sec, rate = 8000) { const n = sec * rate, b = Buffer.alloc(44 + n * 2); b.write('RIFF', 0); b.writeUInt32LE(36 + n * 2, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22); b.writeUInt32LE(rate, 24); b.writeUInt32LE(rate * 2, 28); b.writeUInt16LE(2, 32); b.writeUInt16LE(16, 34); b.write('data', 36); b.writeUInt32LE(n * 2, 40); return b; }
require('./round538-harness.cjs')(async ({ p, errors }) => {
  const toast = () => p.evaluate(() => (document.getElementById('vpToast') || {}).textContent || '');
  const clearToast = () => p.evaluate(() => { const t = document.getElementById('vpToast'); if (t) t.textContent = ''; });
  const blur = () => p.evaluate(() => { const a = document.activeElement; if (a && a.blur) a.blur(); document.body.click(); });

  await p.evaluate(() => localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en' })));
  await p.reload();
  await p.waitForFunction(() => window.__vpMainOk325);
  await p.waitForTimeout(600);
  await blur();

  // 1. Nothing open: S says why it cannot save a moment.
  await clearToast();
  await p.keyboard.press('s');
  await p.waitForTimeout(400);
  const nothing = await toast();
  assert.match(nothing, /Load a video first, then save a moment/, 'with nothing open S says what is missing (' + nothing + ')');

  // 2. A text box keeps it quiet, like every other key.
  await p.evaluate(() => { const s = document.getElementById('libSearch'); if (s) s.focus(); });
  await clearToast();
  await p.keyboard.press('s');
  await p.waitForTimeout(350);
  assert.equal(await toast(), '', 'a focused text box keeps the key quiet (' + await toast() + ')');

  // 3. A picked file open: S shuffles, and must not be told to load a video.
  await p.locator('#lpFile').setInputFiles([{ name: 'a.wav', mimeType: 'audio/wav', buffer: wav(20) }, { name: 'b.wav', mimeType: 'audio/wav', buffer: wav(10) }]);
  await p.waitForFunction(() => document.getElementById('lpVideo').duration > 5, null, { timeout: 20000 });
  await p.waitForTimeout(400);
  await blur();
  await clearToast();
  const before = await p.evaluate(() => document.getElementById('lpShuffleBtn').getAttribute('aria-pressed'));
  await p.keyboard.press('s');
  await p.waitForTimeout(450);
  const after = await p.evaluate(() => document.getElementById('lpShuffleBtn').getAttribute('aria-pressed'));
  assert.notEqual(after, before, 'with a file open S still shuffles (' + before + ' -> ' + after + ')');
  assert.doesNotMatch(await toast(), /Load a video first/, 'and it is not told to load a video (' + await toast() + ')');

  assert.deepEqual(errors, []);
  console.log('PASS S says what is missing when nothing is open, stays quiet in a text box, and still shuffles with a file open');
}).catch((e) => { console.error(e); process.exitCode = 1; });
