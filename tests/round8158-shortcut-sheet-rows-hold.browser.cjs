/* Round 8158 (w2): the shortcut sheet is a table a person reads and then presses. Rounds 8139, 8140, 8142,
   8143 and 8149 checked some of its rows against the app; these twelve had never been driven, and a row that
   is wrong is worse than a row that is missing, because it teaches a key that does not do that.
   Each row is driven against a real local file with its own claim read off the app, not off the row:
     [ ]            30 seconds back and forward (clamped at both ends)
     Page Up/Down   one minute back and forward
     Shift+arrows   one second
     Home / End     the start and the end of the file
     Up / Down      volume in the app's own step
     0 - 9          0% to 90% of the file
     G              puts the cursor in the Jump to time box
     \              playback speed back to 1x
     ~              the balance back to the centre
     ( )            steps the frame-rate list, and stops at both ends
     Insert         cycles the subtitle size
     "              adds a chapter at the current time
   Not covered here: the rows that need a link (rounds 8142, 8143), the rows about the queue and the library,
   and the sound preset rows, which are driven elsewhere. */
const assert = require('node:assert/strict');
require('./round445-harness.cjs')(async ({ p, pick, files, errors }) => {
  await pick([files[0]]);
  await p.waitForFunction(() => { const v = document.querySelector('#lpVideo'); return v && isFinite(v.duration); }, null, { timeout: 30000 });
  const dur = await p.evaluate(() => document.querySelector('#lpVideo').duration);
  const st = () => p.evaluate(() => {
    const v = document.querySelector('#lpVideo');
    return { t: +v.currentTime.toFixed(2), vol: +v.volume.toFixed(3), rate: v.playbackRate, focus: document.activeElement ? (document.activeElement.id || document.activeElement.tagName) : null };
  });
  const park = async (x) => { await p.evaluate((y) => { const v = document.querySelector('#lpVideo'); v.pause(); v.currentTime = y; v.dispatchEvent(new Event('timeupdate')); }, x); await p.waitForTimeout(220); };
  const press = async (k) => { await p.keyboard.press(k); await p.waitForTimeout(220); };
  const near = (a, b, tol, what) => assert.ok(Math.abs(a - b) <= tol, what + ': ' + a + ' vs ' + b);

  // [ ] : thirty seconds each way, parked where the file is long enough for the step to be visible rather than
  // clamped - a step measured only at the end of the file cannot tell 30 seconds from 20.
  await park(2); await press(']'); near((await st()).t, 32, 0.6, '] goes 30 seconds forward');
  await press('['); near((await st()).t, 2, 0.6, '[ comes 30 seconds back');

  // Page Up / Page Down : one minute each way. This clip is 35 seconds, so both ends of a minute step land
  // outside the file and the app clamps - which is the behaviour a person sees, and what is asserted here.
  await park(2); await press('PageDown'); near((await st()).t, dur, 0.6, 'Page Down goes past the end and stops at it');
  await press('PageUp'); near((await st()).t, 0, 0.6, 'Page Up comes back a minute, to the start');

  // Shift + arrows : one second each way.
  await park(20); await press('Shift+ArrowRight'); near((await st()).t, 21, 0.3, 'Shift+Right goes one second forward');
  await press('Shift+ArrowLeft'); near((await st()).t, 20, 0.3, 'Shift+Left comes one second back');

  // Home / End.
  await park(15); await press('Home'); near((await st()).t, 0, 0.3, 'Home goes to the start');
  await press('End'); near((await st()).t, dur, 1.2, 'End goes to the end');

  // Up / Down : volume, in the app's own step.
  await p.evaluate(() => { document.querySelector('#lpVideo').volume = 0.5; });
  const v0 = (await st()).vol; await press('ArrowUp'); const v1 = (await st()).vol;
  assert.ok(v1 > v0, 'Up turns the volume up: ' + v0 + ' -> ' + v1);
  await press('ArrowDown'); near((await st()).vol, v0, 0.001, 'and Down turns it back down');

  // Digits: 0% to 90% of the file.
  for (const [key, pct] of [['1', 0.1], ['5', 0.5], ['9', 0.9], ['0', 0]]) {
    await park(dur / 2); await press(key);
    near((await st()).t, dur * pct, Math.max(0.6, dur * 0.01), key + ' jumps to ' + Math.round(pct * 100) + '%');
  }

  // G puts the cursor in the Jump to time box.
  await press('g'); assert.equal((await st()).focus, 'lpJump', 'G focuses the Jump to time box: ' + (await st()).focus);
  // The sheet says these keys stay quiet while you are typing in a text box, and G has just put the cursor in
  // one - so the rest of this test blurs it first. (That is also why the first version of this test failed at
  // the backslash: the key was correctly ignored, not broken.)
  await p.evaluate(() => { if (document.activeElement && document.activeElement.blur) document.activeElement.blur(); });
  await p.waitForTimeout(150);

  // \ puts the playback speed back to 1x.
  await p.evaluate(() => { const b = document.getElementById('lpSpeed15Btn'); if (b) b.click(); });
  await p.waitForTimeout(250);
  assert.ok((await st()).rate > 1, 'the speed was moved off 1x first: ' + (await st()).rate);
  await press('\\'); near((await st()).rate, 1, 0.001, '\\ puts the speed back to 1x');

  // ~ puts the balance back to the centre.
  await p.evaluate(() => { const b = document.getElementById('lpBal'); if (b) { b.value = '60'; b.dispatchEvent(new Event('input', { bubbles: true })); } });
  await p.waitForTimeout(200);
  assert.equal(await p.evaluate(() => document.getElementById('lpBal').value), '60', 'the balance was moved off centre first');
  await press('~');
  assert.equal(await p.evaluate(() => document.getElementById('lpBal').value), '0', '~ puts the balance back to the centre');

  // ( ) : the frame-rate list, stopping at both ends.
  const fps = () => p.evaluate(() => { const s = document.getElementById('lpFps'); return s ? s.selectedIndex : -1; });
  const n = await p.evaluate(() => document.getElementById('lpFps').options.length);
  for (let i = 0; i < n + 2; i++) await press(')');
  assert.equal(await fps(), n - 1, ') stops at the top of the list');
  for (let i = 0; i < n + 2; i++) await press('(');
  assert.equal(await fps(), 0, '( stops at the bottom of the list');

  // Insert cycles the subtitle size.
  const size = () => p.evaluate(() => Array.from(document.querySelectorAll('#lpSubSizes .chip')).filter((b) => b.classList.contains('active')).map((b) => b.textContent)[0] || null);
  const s0 = await size(); await press('Insert'); const s1 = await size();
  assert.ok(s1 && s1 !== s0, 'Insert moves the subtitle size on: ' + s0 + ' -> ' + s1);

  // " adds a chapter at the current time.
  await park(7);
  const chapters = () => p.evaluate(() => Array.from(document.querySelectorAll('#lpChList .ch-go')).map((b) => b.textContent));
  const c0 = await chapters();
  await press('"');
  const c1 = await chapters();
  assert.equal(c1.length, c0.length + 1, 'a chapter was added: ' + JSON.stringify(c0) + ' -> ' + JSON.stringify(c1));
  assert.match(c1.join(' '), /0:07/, 'and it sits at the time the file was parked at: ' + JSON.stringify(c1));
});
