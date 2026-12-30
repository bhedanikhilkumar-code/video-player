// Round 16539 (w11): every trim chip refused in silence when its end could not move, with the chip live the whole time.
// Measured on the base (app-3.f1089448-era, 30 s fixture) with a 0:10-0:12 loop: A+ stopped at 0:11.5 - the 0.5 s the two
// ends keep between them - and said nothing; A- at the start of the file and B+ at the end of the file did the same. Halve
// and Double already say why they cannot go further (7577, 16471), so the four trim chips say it too.
// GUARD-BUDGET: 120 s
// Run: NODE_PATH=/workspace/vp-test-tools/node_modules node tests/round16539-a-trim-chip-that-cannot-move-says-why.browser.cjs
const assert = require('node:assert/strict');
const path = require('node:path');
process.chdir(path.join(__dirname, '..'));
const FILE = path.resolve(__dirname, 'round9218-thirty-seconds.mp4');
const SMALL = 'The loop is already as small as it can get.';
const START = 'The loop already starts at the beginning of the video.';
const END = 'The loop already runs to the end of the video.';

require('./round538-harness.cjs')(async ({ p }) => {
  const now = () => p.evaluate(() => ({
    t: Number(((document.getElementById('lpVideo') || {}).currentTime || 0).toFixed(2)),
    msg: (document.getElementById('lpLoopMsg') || {}).textContent || '',
    toast: ((document.getElementById('vpToast') || {}).textContent || '').trim(),
  }));
  const seek = async (x) => { await p.evaluate((v) => { const el = document.getElementById('lpVideo'); el.pause(); el.currentTime = v; }, x); await p.waitForTimeout(300); };
  const press = (id) => p.evaluate((i) => { const b = document.getElementById(i); if (b) b.click(); }, id);
  const step = (d) => p.evaluate((dd) => {
    const c = document.querySelector('#lpTrimRow7558 .chip[data-trim="' + dd + '"]');
    if (!c) return 'missing';
    c.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, button: 0 }));
    c.dispatchEvent(new PointerEvent('pointerup', { bubbles: true }));
    return c.disabled ? 'disabled' : 'live';
  }, d);
  const holdUntilStuck = async (d, max) => {
    let before = (await now()).msg, refused = 0;
    for (let i = 0; i < max; i++) {
      await step(d);
      await p.waitForTimeout(90);
      const s = await now();
      if (s.msg === before) { refused = i + 1; break; }
      before = s.msg;
    }
    assert.ok(refused > 0, 'the trim chip ' + d + ' stopped moving inside ' + max + ' presses, which is the state this guard needs');
    return { line: (await now()).msg, toast: (await now()).toast };
  };
  await p.evaluate(() => localStorage.clear());
  await p.reload();
  await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 60000 });
  await p.evaluate(() => { const k = document.getElementById('langOfferEn'); if (k) k.click(); });
  await p.waitForTimeout(300);
  await p.setInputFiles('#lpFile', [FILE]);
  await p.waitForFunction(() => { const v = document.getElementById('lpVideo'); return v && v.duration > 0; }, null, { timeout: 20000 });
  await seek(10); await press('lpSetA'); await p.waitForTimeout(150);
  await seek(12); await press('lpSetB'); await p.waitForTimeout(200);
  assert.match((await now()).msg, /B 0:12/, 'premise: the loop is 0:10-0:12 - ' + JSON.stringify((await now()).msg));

  // 1. A+ up to the 0.5 s the two ends keep between them
  const gap = await holdUntilStuck('a+', 12);
  assert.match(gap.line, /A 0:11\.5/, 'premise: A+ reached the gap limit - ' + JSON.stringify(gap.line));
  assert.equal(gap.toast, SMALL,
    'the trim chip that cannot bring the start closer to the end says why - got ' + JSON.stringify(gap.toast));

  // 2. A- down to the start of the file, on the one-second step so the walk is short
  await p.waitForTimeout(1300);
  await press('lpTrimStepCoarse7569');
  await p.waitForTimeout(200);
  const start = await holdUntilStuck('a-', 20);
  assert.match(start.line, /A 0:00 /, 'premise: A- reached the start of the file - ' + JSON.stringify(start.line));
  assert.equal(start.toast, START,
    'the trim chip that cannot move the start before the file says why - got ' + JSON.stringify(start.toast));

  // 3. B+ up to the end of the file
  await p.waitForTimeout(1300);
  await press('lpLoopClear');
  await p.waitForTimeout(300);
  await seek(0); await press('lpSetA'); await p.waitForTimeout(150);
  await seek(29.9); await press('lpSetB'); await p.waitForTimeout(200);
  await p.waitForTimeout(1300);
  const end = await holdUntilStuck('b+', 20);
  assert.match(end.line, /B 0:29\.9/, 'premise: B+ reached the end of the file - ' + JSON.stringify(end.line));
  assert.equal(end.toast, END,
    'the trim chip that cannot move the end past the file says why - got ' + JSON.stringify(end.toast));
  console.log('round16539: a trim chip that cannot move an end says why');
});
