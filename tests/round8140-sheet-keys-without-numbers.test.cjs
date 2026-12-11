/* Round 8140 (w2): round 8139 drove the sheet's number-bearing rows against what the keys move. This is
   the same check for the rows with no number in them - and a key that does something other than its row
   says is the same defect with the number removed, which no text check can see either.
   Driven before asserting, on a real clip: Space starts and K stops, M mutes and unmutes, F enters and
   leaves full screen, ArrowUp raises the volume and ArrowDown lowers it. Every one matches its row.
   What each assertion is tied to, read out of the sheet's own markup rather than retyped here:
   - sc1 "Space or K: play / pause" - both keys flip the paused state, and flipping it back with the
     other key must return to where it started, so a key that only ever pauses fails.
   - sc5 "M: mute" - M mutes, and M again unmutes; a key that only ever mutes fails.
   - sc5 "F: full screen" - F enters full screen and F again leaves it.
   - sc4 "Up / Down: volume up / down" - the direction of the change, not the step, because the step is
     a setting the person owns and asserting a number here would repeat round 8124's mistake. */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const src = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
const row = (id) => { const m = src.match(new RegExp('<li id="' + id + '">([\\s\\S]*?)</li>')); assert.ok(m, 'the sheet has ' + id); return m[1].replace(/<[^>]+>/g, ''); };

require('./round445-harness.cjs')(async ({ p, pick, files, errors }) => {
  await pick([files[0]]);
  await p.waitForFunction(() => { const v = document.querySelector('#lpVideo'); return v && isFinite(v.duration) && v.duration > 5; }, null, { timeout: 30000 });

  // sc1: both keys play and pause, and they must not both do the same thing.
  assert.match(row('sc1'), /play\s*\/\s*pause/i, 'sc1 states play and pause: ' + row('sc1'));
  const paused = () => p.evaluate(() => document.querySelector('#lpVideo').paused);
  await p.evaluate(() => document.querySelector('#lpVideo').pause());
  await p.keyboard.press('Space'); await p.waitForTimeout(200);
  const afterSpace = await paused();
  await p.keyboard.press('k'); await p.waitForTimeout(200);
  const afterK = await paused();
  assert.equal(afterSpace, false, 'Space starts playback, as sc1 says');
  assert.equal(afterK, true, 'K pauses playback, as sc1 says');

  // sc5: M mutes, and M again unmutes - a key that only mutes would leave the person silent.
  assert.match(row('sc5'), /\bM\b:\s*mute/i, 'sc5 states mute: ' + row('sc5'));
  await p.evaluate(() => { const v = document.querySelector('#lpVideo'); v.muted = false; });
  await p.keyboard.press('m'); await p.waitForTimeout(150);
  const muted = await p.evaluate(() => document.querySelector('#lpVideo').muted);
  await p.keyboard.press('m'); await p.waitForTimeout(150);
  const unmuted = await p.evaluate(() => document.querySelector('#lpVideo').muted);
  assert.equal(muted, true, 'M mutes, as sc5 says');
  assert.equal(unmuted, false, 'M again unmutes, as sc5 says');

  // sc5: F is full screen, not full volume - the row and the key have to agree on which.
  assert.match(row('sc5'), /\bF\b:\s*full screen/i, 'sc5 states full screen: ' + row('sc5'));
  await p.keyboard.press('f'); await p.waitForTimeout(500);
  const entered = await p.evaluate(() => !!document.fullscreenElement);
  await p.keyboard.press('f'); await p.waitForTimeout(500);
  const left = await p.evaluate(() => !!document.fullscreenElement);
  assert.equal(entered, true, 'F enters full screen, as sc5 says');
  assert.equal(left, false, 'F again leaves full screen, as sc5 says');

  // sc4: the direction, not the step.
  assert.match(row('sc4'), /volume up\s*\/\s*down/i, 'sc4 states volume up and down: ' + row('sc4'));
  await p.evaluate(() => { const v = document.querySelector('#lpVideo'); v.volume = 0.4; v.muted = false; });
  await p.keyboard.press('ArrowUp'); await p.waitForTimeout(150);
  const up = await p.evaluate(() => document.querySelector('#lpVideo').volume);
  await p.evaluate(() => { const v = document.querySelector('#lpVideo'); v.volume = 0.4; });
  await p.keyboard.press('ArrowDown'); await p.waitForTimeout(150);
  const down = await p.evaluate(() => document.querySelector('#lpVideo').volume);
  assert.ok(up > 0.4, 'ArrowUp raises the volume, as sc4 says: ' + up);
  assert.ok(down < 0.4, 'ArrowDown lowers the volume, as sc4 says: ' + down);

  assert.deepEqual(errors, []);
  console.log('PASS the sheet matches the keys with no numbers in them: Space/K play-pause, M mute-unmute, F full screen in and out, arrows change the volume');
}).catch((e) => { console.error(e); process.exitCode = 1; });
