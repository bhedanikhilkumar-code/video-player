// Round 9391: the subtitle timing row takes the number a person already knows.
//
// A subtitle grabbed for a different release is often a specific amount out - 12.3 seconds - and the row could only
// step half a second at a time. The typed box sets it in tenths, inside the same one-minute ceiling the chips keep,
// through the same road (the track's offset, or the own-subtitle store for a local file) so both surfaces move together
// and the correction is saved for the video exactly as a tap saves it.
const assert = require('node:assert/strict');

require('./round538-harness.cjs')(async ({ p }) => {
  await p.setViewportSize({ width: 390, height: 844 });
  await p.setInputFiles('#lpFile', __dirname + '/round9218-thirty-seconds.mp4');
  await p.waitForTimeout(1200);
  await p.setInputFiles('#subFile314', __dirname + '/f6-sync.vtt');
  await p.waitForTimeout(1200);

  const state = () => p.evaluate(() => ({
    row: (document.getElementById('lpSubSyncVal') || {}).textContent || '',
    msg: (document.getElementById('lpSubSyncMsg') || {}).textContent || '',
    cue: ((window.__vpSubVtt314 ? window.__vpSubVtt314() : '') || '').match(/(\d\d:\d\d:\d\d\.\d\d\d) --> /),
  }));
  // The row sits deep in a very long page, so the box is driven the way the app's own tests drive chips there: set the
  // value and press the button in the page.
  const type = async (value) => {
    await p.evaluate((v) => {
      const i = document.getElementById('lpSubTypedIn');
      i.value = String(v);
      i.dispatchEvent(new Event('input', { bubbles: true }));
      document.getElementById('lpSubTypedGo').click();
    }, value);
    await p.waitForTimeout(400);
    return state();
  };

  const present = await p.evaluate(() => !!document.getElementById('lpSubTypedIn') && !!document.getElementById('lpSubTypedGo'));
  assert.ok(present, 'the timing row has a box to type the shift into, and a button that sets it');

  const a = await type('12.3');
  assert.equal(a.row.trim(), '+12.3 s', 'the row reads the number that was typed (' + a.row.trim() + ')');
  assert.equal(a.cue && a.cue[1], '00:00:12.800', 'and the cues moved by 12.3 seconds, not 12.5 (first cue at ' + (a.cue && a.cue[1]) + ')');
  assert.match(a.msg, /Subtitles shifted by \+12\.3 s/, 'and the line says what it did: ' + a.msg);

  const b = await type('-3');
  assert.equal(b.row.trim(), '-3.0 s', 'a negative number works the same way (' + b.row.trim() + ')');
  // The only cue starts at 0.5 s, so three seconds earlier takes it out of the video altogether - the rule round 8150
  // settled - and the row still reads the timing the person asked for.
  assert.equal(b.cue, null, 'a shift that pushes the only cue before the start drops it, as it always has (' + (b.cue && b.cue[1]) + ')');

  const c = await type('999');
  assert.equal(c.row.trim(), '+60.0 s', 'a number past the ceiling stops at one minute, the same limit the chips keep (' + c.row.trim() + ')');

  const d = await type('abc');
  assert.match(d.msg, /Type a number of seconds/i, 'a word instead of a number is answered, not silently ignored: ' + d.msg);
  assert.equal(d.row.trim(), '+60.0 s', 'and the timing stays where it was (' + d.row.trim() + ')');

  // Enter sets it too, which is how a number box is used.
  await p.evaluate(() => {
    const i = document.getElementById('lpSubTypedIn');
    i.focus();
    i.value = '2.5';
    i.dispatchEvent(new Event('input', { bubbles: true }));
    i.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
  });
  await p.waitForTimeout(400);
  const e = await state();
  assert.equal(e.row.trim(), '+2.5 s', 'Enter sets the timing as well (' + e.row.trim() + ')');

  // The typed value reaches the file the app saves.
  const [dl] = await Promise.all([p.waitForEvent('download', { timeout: 10000 }), p.evaluate(() => document.getElementById('lpSubSaveBtn').click())]);
  const saved = require('node:fs').readFileSync(await dl.path(), 'utf8');
  assert.match(saved, /NOTE vp-shift=2\.5/, 'and the saved file says the shift it carries: ' + JSON.stringify(saved.slice(0, 60)));

  console.log('Round 9391: typed 12.3 -> ' + a.row.trim() + ' (cue ' + a.cue[1] + '), -3 -> ' + b.row.trim() + ', 999 -> ' + c.row.trim() + ', "abc" answered, Enter -> ' + e.row.trim() + ', saved note carries 2.5');
  process.exit(0);
});
