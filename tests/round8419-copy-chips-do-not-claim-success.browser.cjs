// Thirty copy chips wrote the clipboard inside a bare try/catch and then said "Copied: ..." whatever
// happened. A refused clipboard rejects the promise rather than throwing, so the catch caught nothing, the
// toast fired anyway, and the failure surfaced only in the console. They go through the shared helper now:
// no chip claims success when the write was refused, and every chip still says something.
// Round 8419.
const assert = require('node:assert/strict');
function wav(sec, rate = 8000) { const n = sec * rate, b = Buffer.alloc(44 + n * 2); b.write('RIFF', 0); b.writeUInt32LE(36 + n * 2, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22); b.writeUInt32LE(rate, 24); b.writeUInt32LE(rate * 2, 28); b.writeUInt16LE(2, 32); b.writeUInt16LE(16, 34); b.write('data', 36); b.writeUInt32LE(n * 2, 40); return b; }
require('./round538-harness.cjs')(async ({ p, errors }) => {
  const toast = () => p.evaluate(() => (document.getElementById('vpToast') || {}).textContent || '');
  const clear = () => p.evaluate(() => { const t = document.getElementById('vpToast'); if (t) t.textContent = ''; });

  await p.evaluate(() => localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en' })));
  await p.reload();
  await p.waitForFunction(() => window.__vpMainOk325);
  await p.waitForTimeout(500);
  // A real video file, so the chips that report resolution, aspect and quality have something to report.
  await p.locator('#lpFile').setInputFiles(require('./round548-video-fixture.cjs')());
  await p.waitForFunction(() => document.getElementById('lpVideo').duration > 5, null, { timeout: 20000 });
  await p.waitForTimeout(400);

  const ids = await p.evaluate(() => [...document.querySelectorAll('button')].map((b) => b.id).filter((id) => /^lpCopy/.test(id)));
  assert.ok(ids.length >= 25, 'the copy chips are on the page (' + ids.length + ')');

  // The clipboard refuses, the way a permissions policy or an unfocused page does.
  // Both routes have to fail for this to be a refusal: the helper falls back to execCommand, and that
  // fallback succeeding is a real copy, not a lie.
  await p.evaluate(() => {
    Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText: () => Promise.reject(new Error('denied')) } });
    document.execCommand = () => false;
  });

  const silent = [], claimed = [];
  for (const id of ids) {
    await clear();
    await p.evaluate((i) => { const b = document.getElementById(i); if (b) b.click(); }, id);
    await p.waitForTimeout(120);
    const said = await toast();
    if (!said.trim()) silent.push(id);
    else if (/^Copied/.test(said)) claimed.push(id + ' -> ' + said);
  }
  assert.deepEqual(claimed, [], 'no chip claims the text was copied when it was not (' + JSON.stringify(claimed.slice(0, 4)) + ')');
  assert.deepEqual(silent, [], 'and no chip goes silent about the refusal (' + JSON.stringify(silent.slice(0, 6)) + ')');
  const oneRefusal = await toast();
  assert.match(oneRefusal, /Could not copy/, 'the refusal uses the wording the other copy paths already use (' + oneRefusal + ')');

  // A working clipboard still earns the success sentence, so the fix is not a blanket "could not copy".
  await p.evaluate(() => { Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText: () => Promise.resolve() } }); });
  await clear();
  await p.evaluate(() => { const b = document.getElementById('lpCopySpeedBtn'); if (b) b.click(); });
  await p.waitForTimeout(300);
  assert.match(await toast(), /^Copied: /, 'a write that succeeds still says Copied (' + await toast() + ')');

  assert.deepEqual(errors, []);
  console.log('PASS no copy chip claims success when the clipboard refuses, every one says why, and success still says Copied');
}).catch((e) => { console.error(e); process.exitCode = 1; });
