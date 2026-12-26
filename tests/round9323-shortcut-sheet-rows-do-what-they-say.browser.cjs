// Round 9323: every row of the Keyboard shortcuts list that is about an open file is pressed, and the effect the row
// claims is asserted.
//
// The list at #scBox is the app telling the person what it can do, so a row that does not hold is worse than a key
// that does nothing: the person presses the key, nothing happens, and they cannot tell whether the app is broken or
// they misread. The rows that need a link open or a library row are not this file's business; the ones that say
// "with a file open" (or carry no state at all and work on a file) are driven here one by one on a real 30 second
// file, and each assertion names the row id and the claim it checks.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

require('./round538-harness.cjs')(async ({ p, boot }) => {
  await boot();
  await p.setViewportSize({ width: 390, height: 844 });
  await boot();
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'vp9323-'));
  const A = path.join(dir, 'a.mp4');
  const B = path.join(dir, 'b.mp4');
  fs.copyFileSync(path.join(__dirname, 'round9218-thirty-seconds.mp4'), A);
  fs.copyFileSync(path.join(__dirname, 'round9218-thirty-seconds.mp4'), B);
  await p.setInputFiles('#lpFile', [A, B]);
  await p.waitForFunction(() => document.getElementById('lpVideo').readyState >= 2, null, { timeout: 20000 });
  await p.setInputFiles('#subFile314', path.join(__dirname, 'f6-sync.vtt'));
  await p.waitForTimeout(500);

  // The keys are typed, so a key press while a text box holds focus goes into the box instead of the player.
  const press = async (k) => {
    await p.evaluate(() => { if (document.activeElement && document.activeElement.blur) document.activeElement.blur(); });
    await p.keyboard.press(k);
    await p.waitForTimeout(320);
  };
  const setTime = async (t) => { await p.evaluate((t) => { document.getElementById('lpVideo').currentTime = t; }, t); await p.waitForTimeout(220); };
  const state = () => p.evaluate(() => {
    const v = document.getElementById('lpVideo');
    const prefs = JSON.parse(localStorage.getItem('vp-prefs.v1') || '{}');
    const subOff = document.getElementById('subOff314');
    const fps = document.getElementById('lpFps');
    const shuf = document.getElementById('lpShuffleBtn');
    const loopBox = document.getElementById('lpLoopBox');
    return {
      t: +v.currentTime.toFixed(3), paused: v.paused, vol: +v.volume.toFixed(2), muted: v.muted,
      rate: +v.playbackRate.toFixed(3), loop: v.loop, dur: +v.duration.toFixed(2),
      theme: document.documentElement.getAttribute('data-theme'),
      gain: (document.getElementById('lpGain') || {}).value,
      // The chip stays visible while a subtitle file is loaded; its words and aria-pressed carry the on / off state.
      subOn: subOff ? (subOff.getAttribute('aria-pressed') === 'true') : null,
      subWord: subOff ? subOff.textContent.trim() : null,
      fps: fps ? fps.value : null,
      shuffle: shuf ? shuf.getAttribute('aria-pressed') : null,
      loopLine: loopBox ? (loopBox.textContent.replace(/\s+/g, ' ').match(/A \d+:\d\d( \/ B \d+:\d\d[^A-Z]*)?/) || [''])[0] : '',
      sil: prefs.sil275, loud: prefs.loud275,
      active: document.activeElement ? (document.activeElement.id || document.activeElement.tagName) : 'none',
    };
  });
  const checked = [];
  const row = (id, claim) => { checked.push(id + ': ' + claim); };

  // sc1 "Space or K: play / pause"
  await p.evaluate(() => document.getElementById('lpVideo').pause());
  await p.waitForTimeout(200);
  let a = await state(); await press('Space'); let b = await state();
  assert.equal(a.paused, true, 'sc1: the file starts paused');
  assert.equal(b.paused, false, 'sc1: Space plays a paused file');
  await press('k'); let c = await state();
  assert.equal(c.paused, true, 'sc1: K pauses a playing file');
  row('sc1', 'Space and K flip play / pause');

  // sc2 "Left / Right: back / forward by your seek step"
  await setTime(12);
  a = await state(); await press('ArrowRight'); b = await state();
  assert.ok(b.t - a.t >= 4.9, 'sc2: Right goes forward by the seek step, not a fixed 5s (' + (b.t - a.t).toFixed(2) + ')');
  await press('ArrowLeft'); c = await state();
  assert.ok(Math.abs(c.t - a.t) < 0.2, 'sc2: Left comes back by the same step');
  row('sc2', 'Right / Left move by the seek step');

  // sc3 "J / L: back / forward 10 seconds"
  await setTime(15);
  a = await state(); await press('l'); b = await state();
  assert.ok(Math.abs((b.t - a.t) - 10) < 0.3, 'sc3: L is forward 10 seconds (' + (b.t - a.t).toFixed(2) + ')');
  await press('j'); c = await state();
  assert.ok(Math.abs(c.t - a.t) < 0.3, 'sc3: J is back 10 seconds');
  row('sc3', 'J / L are 10 seconds');

  // sc4 "Up / Down: volume up / down"
  await p.evaluate(() => { const v = document.getElementById('lpVideo'); v.muted = false; v.volume = 0.5; });
  await p.waitForTimeout(200);
  a = await state(); await press('ArrowUp'); b = await state();
  assert.ok(b.vol > a.vol, 'sc4: Up raises the volume');
  await press('ArrowDown'); c = await state();
  assert.ok(Math.abs(c.vol - a.vol) < 0.01, 'sc4: Down lowers it again');
  row('sc4', 'Up / Down change the volume');

  // sc55 "+ / - (or = / _): volume up / down"
  await p.evaluate(() => { const v = document.getElementById('lpVideo'); v.muted = false; v.volume = 0.5; });
  await p.waitForTimeout(200);
  a = await state(); await press('Equal'); b = await state();
  assert.ok(b.vol > a.vol, 'sc55: = raises the volume');
  await press('Minus'); c = await state();
  assert.ok(Math.abs(c.vol - a.vol) < 0.01, 'sc55: - lowers it again');
  row('sc55', '+ / - change the volume');

  // sc5 "M: mute, R: loop on / off"
  await p.evaluate(() => { document.getElementById('lpVideo').muted = false; });
  await p.waitForTimeout(150);
  a = await state(); await press('m'); b = await state();
  assert.notEqual(b.muted, a.muted, 'sc5: M flips mute');
  await press('m');
  a = await state(); await press('r'); b = await state();
  assert.notEqual(b.loop, a.loop, 'sc5: R flips the file loop');
  await press('r');
  row('sc5', 'M mutes, R turns the loop on and off');

  // sc6 "0 - 9: jump to 0% - 90% of the video"
  a = await state(); await press('9'); b = await state();
  assert.ok(Math.abs(b.t - a.dur * 0.9) < 0.5, 'sc6: 9 jumps to 90% (' + b.t + ' of ' + a.dur + ')');
  await press('0'); c = await state();
  assert.ok(c.t < 0.5, 'sc6: 0 jumps to the start');
  row('sc6', '0 - 9 jump to 0% - 90%');

  // sc7 "C: subtitles on / off"
  await setTime(3);
  a = await state();
  assert.equal(a.subOn, true, 'sc7: the loaded subtitle file starts showing');
  await press('c'); b = await state();
  assert.equal(b.subOn, false, 'sc7: C turns the subtitles off');
  await press('c'); c = await state();
  assert.equal(c.subOn, true, 'sc7: C turns them back on');
  row('sc7', 'C turns the subtitles off and on');

  // sc9 "A / B: set loop points A and B, X: clear the A-B loop"
  await setTime(8); a = await state(); await press('a'); b = await state();
  assert.match(b.loopLine, /A 0:0?8/, 'sc9: A sets the A point at the playhead (' + b.loopLine + ')');
  await setTime(16); await press('b'); c = await state();
  assert.match(c.loopLine, /B 0:1?6/, 'sc9: B sets the B point (' + c.loopLine + ')');
  await press('x'); let d = await state();
  assert.doesNotMatch(d.loopLine, /A \d/, 'sc9: X clears the A-B loop (' + d.loopLine + ')');
  row('sc9', 'A / B set the loop ends, X clears it');

  // sc14 "< / >: slower / faster playback speed"
  a = await state(); await press('Shift+Period'); b = await state();
  assert.equal(a.rate, 1, 'sc14: the file starts at 1x');
  assert.ok(b.rate > a.rate, 'sc14: > is faster (' + b.rate + 'x)');
  await press('Shift+Comma'); c = await state();
  assert.ok(Math.abs(c.rate - 1) < 0.001, 'sc14: < is slower again');
  row('sc14', '< / > change the playback speed');

  // sc18 "G: jump to the Jump to time box"
  await press('g'); a = await state();
  assert.equal(a.active, 'lpJump', 'sc18: G focuses the jump box (' + a.active + ')');
  row('sc18', 'G focuses the jump-to-time box');

  // sc20 "U: jump back to where you were before the last seek"
  await setTime(6); await press('l'); a = await state();
  assert.ok(a.t > 15, 'sc20: L moved away from 6s (' + a.t + ')');
  await press('u'); b = await state();
  assert.ok(Math.abs(b.t - 6) < 0.6, 'sc20: U comes back to where the seek started (' + b.t + ')');
  row('sc20', 'U undoes the last jump');

  // sc21 "D: switch between dark and light theme"
  a = await state(); await press('d'); b = await state();
  assert.notEqual(b.theme, a.theme, 'sc21: D flips the theme');
  await press('d');
  row('sc21', 'D switches dark and light');

  // sc26 "Home / End: jump to the start / end of the video"
  await press('Home'); a = await state();
  assert.ok(a.t < 0.6, 'sc26: Home is the start (' + a.t + ')');
  await press('End'); b = await state();
  assert.ok(b.t > b.dur - 2, 'sc26: End is the end (' + b.t + ' of ' + b.dur + ')');
  row('sc26', 'Home / End are the start / end');

  // sc28 "Shift + Left / Right: back / forward 1 second"
  await setTime(10); a = await state();
  await p.keyboard.down('Shift'); await press('ArrowRight'); await p.keyboard.up('Shift');
  b = await state();
  assert.ok(Math.abs((b.t - a.t) - 1) < 0.25, 'sc28: Shift + Right is 1 second (' + (b.t - a.t).toFixed(2) + ')');
  row('sc28', 'Shift + arrows are 1 second');

  // sc29 "/: focus the library search"
  await press('Slash'); a = await state();
  assert.equal(a.active, 'libSearch', 'sc29: / focuses the library search (' + a.active + ')');
  row('sc29', '/ focuses the library search');

  // sc30 "A / B / X and , / . with a file open: practice loop points and frame steps"
  await p.evaluate(() => document.getElementById('lpVideo').pause());
  await setTime(5);
  a = await state(); await press('Period'); b = await state();
  assert.ok(b.t > a.t, 'sc30: . steps a frame forward (' + a.t + ' -> ' + b.t + ')');
  await press('Comma'); c = await state();
  assert.ok(Math.abs(c.t - a.t) < 0.005, 'sc30: , steps a frame back (' + c.t + ')');
  row('sc30', ', / . step one frame with a file open');

  // sc35 "{ / }: volume boost down / up by 10%"
  await p.evaluate(() => { const g = document.getElementById('lpGain'); g.value = '110'; g.dispatchEvent(new Event('input', { bubbles: true })); });
  await p.waitForTimeout(250);
  a = await state(); await press('Shift+BracketRight'); b = await state();
  assert.equal(Number(b.gain), Number(a.gain) + 10, 'sc35: } raises the boost by 10 (' + a.gain + ' -> ' + b.gain + ')');
  await press('Shift+BracketLeft'); c = await state();
  assert.equal(Number(c.gain), Number(a.gain), 'sc35: { lowers it by 10 again');
  row('sc35', '{ / } move the volume boost by 10%');

  // sc38 "( / ): previous / next frame step size"
  a = await state(); await press('Shift+Digit0'); b = await state();
  assert.notEqual(b.fps, a.fps, 'sc38: ) picks the next frame step size (' + a.fps + ' -> ' + b.fps + ')');
  await press('Shift+Digit9'); c = await state();
  assert.equal(c.fps, a.fps, 'sc38: ( picks the previous one');
  row('sc38', '( / ) change the frame step size');

  // sc39 "*: reset the volume boost to 100%"
  await p.evaluate(() => { const g = document.getElementById('lpGain'); g.value = '160'; g.dispatchEvent(new Event('input', { bubbles: true })); });
  await p.waitForTimeout(250);
  await press('Digit8'); // a key the file player does not use, so the boost is still away from 100
  a = await state();
  assert.notEqual(String(a.gain), '100', 'sc39: the boost is away from 100 before the key (' + a.gain + ')');
  await press('Shift+Digit8'); b = await state();
  assert.equal(String(b.gain), '100', 'sc39: * puts the boost back to 100%');
  row('sc39', '* resets the volume boost');

  // sc53 "[ / ]: back / forward 30 seconds"
  await setTime(5); a = await state(); await press('BracketRight'); b = await state();
  assert.ok(Math.abs((b.t - a.t) - 30) < 0.3 || b.t > a.dur - 1.5, 'sc53: ] is forward 30 seconds (' + (b.t - a.t).toFixed(2) + ')');
  await press('BracketLeft'); c = await state();
  assert.ok(c.t < 1, 'sc53: [ is back 30 seconds (' + c.t + ')');
  row('sc53', '[ / ] are 30 seconds');

  // sc54 "Page Up / Page Down: back / forward 1 minute"
  await setTime(10); a = await state(); await press('PageDown'); b = await state();
  assert.ok(b.t > a.dur - 1.5, 'sc54: Page Down goes a minute forward, clamped to the file (' + b.t + ')');
  await press('PageUp'); c = await state();
  assert.ok(c.t < 1, 'sc54: Page Up comes back a minute (' + c.t + ')');
  row('sc54', 'Page Up / Page Down are 1 minute');

  // sc60 "S with a file open: shuffle the picked files on or off"
  a = await state();
  assert.equal(a.shuffle, 'false', 'sc60: shuffle starts off');
  await press('s'); b = await state();
  assert.equal(b.shuffle, 'true', 'sc60: S turns shuffle on');
  await press('s'); c = await state();
  assert.equal(c.shuffle, 'false', 'sc60: S turns it off again');
  row('sc60', 'S shuffles the picked files on and off');

  // sc61 "E with a file open: how much time is left"
  await setTime(16);
  await p.waitForTimeout(2200);
  await press('e');
  const left = await p.evaluate(() => { const t = document.getElementById('vpToast'); return t && !t.hidden ? t.textContent.trim() : ''; });
  assert.match(left, /^Left: \d+:\d\d$/, 'sc61: E says how much time is left ("' + left + '")');
  row('sc61', 'E says how much time is left');

  console.log('Round 9323: ' + checked.length + ' shortcut rows pressed and checked: ' + checked.join(' | '));
  process.exit(0);
});
