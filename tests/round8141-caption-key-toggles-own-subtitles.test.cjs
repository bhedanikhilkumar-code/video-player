/* Round 8141 (w2): the sheet says "C: subtitles on / off". Driven with the app's own subtitle file loaded
   - the overlay this player draws itself - C did nothing at all. The toggle the key calls only knows the
   chip that turns a <track> off, and the overlay is not a track, so both of its branches missed: the
   first had no chip to press, the second had no track to switch. A person reading the sheet, loading
   their own .srt and pressing C got no reaction and no explanation.
   Fixed by pressing the chip that already owns that state - the on/off chip in the own-subtitle row -
   when it is there, and falling through to the track toggle when it is not.
   Driving it also found a second defect in the same key, which is why the test asserts three states and
   not two: turning subtitles back ON left the line hidden until the next timeupdate, so on a paused file
   the chip said "on" over an empty screen. The chip now repaints the line when it turns them on.
   Red first on the pristine tree at the first assertion: pressing C left the overlay visible. */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const src = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
const row = src.match(/<li id="sc7">([\s\S]*?)<\/li>/);
assert.ok(row, 'the sheet has the caption row');
assert.match(row[1].replace(/<[^>]+>/g, ''), /subtitles on\s*\/\s*off/i, 'the row promises on and off: ' + row[1]);

require('./round445-harness.cjs')(async ({ p, pick, files, errors }) => {
  await pick([files[0]]);
  await p.waitForFunction(() => { const v = document.querySelector('#lpVideo'); return v && isFinite(v.duration) && v.duration > 5; }, null, { timeout: 30000 });

  const srt = '1\n00:00:00,000 --> 00:00:06,000\nHello caption\n\n2\n00:00:06,000 --> 00:00:12,000\nSecond line\n';
  await p.evaluate((text) => {
    const input = document.getElementById('subFile314');
    const f = new File([text], 'probe.srt', { type: 'text/plain' });
    Object.defineProperty(input, 'files', { value: [f], configurable: true });
    input.dispatchEvent(new Event('change', { bubbles: true }));
  }, srt);
  await p.waitForTimeout(800);
  await p.evaluate(() => { const v = document.querySelector('#lpVideo'); v.pause(); v.currentTime = 2; v.dispatchEvent(new Event('timeupdate')); });
  await p.waitForTimeout(400);

  const state = () => p.evaluate(() => { const ov = document.getElementById('subOv314'); return { hidden: ov ? ov.hidden : null, text: ov ? ov.textContent.trim() : null }; });

  const shown = await state();
  assert.equal(shown.hidden, false, 'the own subtitle line is on screen before the key is pressed: ' + JSON.stringify(shown));
  assert.equal(shown.text, 'Hello caption', 'the line is the cue under the playhead: ' + shown.text);

  await p.keyboard.press('c'); await p.waitForTimeout(400);
  const off = await state();
  assert.equal(off.hidden, true, 'C turns the own subtitles off, as the row says');

  await p.keyboard.press('c'); await p.waitForTimeout(400);
  const backOn = await state();
  assert.equal(backOn.hidden, false, 'C turns them back on, as the row says - and without waiting for a playhead move');
  assert.equal(backOn.text, 'Hello caption', 'the line comes back with the cue that is under the playhead: ' + backOn.text);

  assert.deepEqual(errors, []);
  console.log('PASS the caption key toggles the app\'s own subtitles: on "' + shown.text + '" -> off -> on again, with no playhead move');
}).catch((e) => { console.error(e); process.exitCode = 1; });
