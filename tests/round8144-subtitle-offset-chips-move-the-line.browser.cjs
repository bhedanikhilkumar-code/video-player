/* Round 8144 (w2): the subtitle offset chips are labelled "+0.5s" and "-0.5s", and the only thing that
   makes them useful is that the line moves by that much in that direction. Round 191 fixed the direction
   once, in the module's own arithmetic; nothing has driven the chips since, and a caption that runs the
   wrong way is worse than no caption - a person reads the wrong line at the right moment and cannot tell
   whether they misheard.
   Driven with a one-cue .srt through the app's own picker: a cue from 6s to 12s shows at 11.5 and is gone
   at 12.5, because the window is end-exclusive. Four presses of +0.5s put the offset at 2, and the same
   cue now shows at 12.5 and is gone at 14.5 - the window moved later by exactly two seconds. Four presses
   of -0.5s bring it back, and the cue shows at 11.5 again.
   The readout the row shows is asserted too, so the chips and the number beside them cannot disagree. */
const assert = require('node:assert/strict');
require('./round445-harness.cjs')(async ({ p, pick, files, errors }) => {
  await pick([files[0]]);
  await p.waitForFunction(() => { const v = document.querySelector('#lpVideo'); return v && isFinite(v.duration); }, null, { timeout: 30000 });

  await p.evaluate(() => {
    const input = document.getElementById('subFile314');
    const f = new File(['1\n00:00:06,000 --> 00:00:12,000\nCue one\n'], 'probe.srt', { type: 'text/plain' });
    Object.defineProperty(input, 'files', { value: [f], configurable: true });
    input.dispatchEvent(new Event('change', { bubbles: true }));
  });
  await p.waitForTimeout(800);

  const park = async (t) => { await p.evaluate((x) => { const v = document.querySelector('#lpVideo'); v.pause(); v.currentTime = x; v.dispatchEvent(new Event('timeupdate')); }, t); await p.waitForTimeout(300); };
  const line = () => p.evaluate(() => { const ov = document.getElementById('subOv314'); return ov && !ov.hidden ? ov.textContent.trim() : null; });
  const press = async (id, times) => { for (let i = 0; i < times; i++) { await p.evaluate((x) => document.getElementById(x).click(), id); await p.waitForTimeout(120); } };
  const offset = () => p.evaluate(() => window.__vpSubOffNow314 ? window.__vpSubOffNow314() : null);

  // The cue's own window, before anything is moved.
  await park(11.5); assert.equal(await line(), 'Cue one', 'the cue shows inside its own window');
  await park(12.5); assert.equal(await line(), null, 'and is gone after it, the window being end-exclusive');

  // +0.5s four times: the line moves two seconds later.
  await press('subFwd314', 4);
  assert.equal(await offset(), 2, 'four presses of +0.5s add up to two seconds: ' + await offset());
  await park(12.5); assert.equal(await line(), 'Cue one', 'the cue now shows where it used to be gone: later by two seconds');
  await park(14.5); assert.equal(await line(), null, 'and is gone two seconds after its old end');

  // -0.5s four times: back where it started.
  await press('subBack314', 4);
  assert.equal(await offset(), 0, 'four presses back bring the offset to zero: ' + await offset());
  await park(11.5); assert.equal(await line(), 'Cue one', 'the cue shows inside its window again');
  await park(12.5); assert.equal(await line(), null, 'and is gone after it again');

  // The 5-second chips move the same way, five times as far.
  await press('subFwd5', 1);
  assert.equal(await offset(), 5, 'the +5s chip moves the line five seconds: ' + await offset());
  await park(16.5); assert.equal(await line(), 'Cue one', 'the cue shows at its old end plus five');
  await press('subReset314', 1);
  assert.equal(await offset(), 0, 'Reset puts it back to zero: ' + await offset());

  assert.deepEqual(errors, []);
  console.log('PASS the subtitle offset chips move the line by what they say, in the direction they say, and the readout agrees');
}).catch((e) => { console.error(e); process.exitCode = 1; });
