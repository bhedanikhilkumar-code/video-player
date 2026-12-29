/* Round 8114 (w2) - a pin, not a fix. The shortcut sheet documents six sound keys, and none of them
   was pinned against the control each one moves: a key can stop working without any test noticing,
   because most of these act silently (no toast) and a toast would only prove the app spoke, not that
   the value moved. Each key here is measured against its own readout, with a precondition that puts
   the value somewhere else first so the key has something to change.

   Rows covered, from the sheet: "*" reset the volume boost to 100%; "~" put the balance back to the
   centre; F3 / F4 balance left / right; F10 sound back to normal (boost, balance, equalizer); "\"
   playback speed back to 1x.

   All six pass on the tree as it stands, which is why this is a pin. Proven able to fail: with the
   "*" handler's reset removed in a mutation that was not committed, the first assertion goes red. */
const assert = require('node:assert/strict');
require('./round445-harness.cjs')(async ({ p, pick, files, origin }) => {
  await p.goto(origin + '/?v=dQw4w9WgXcQ&cb=8114');
  await p.waitForFunction(() => window.__vpMainOk325 && !document.getElementById('controls').hidden);
  await pick(files.slice(0, 1));
  await p.waitForFunction(() => document.querySelector('#lpVideo').readyState >= 2);
  await p.waitForTimeout(600);

  const read = () => p.evaluate(() => ({
    gain: Number(document.getElementById('lpGain').value),
    bal: Number(document.getElementById('lpBal').value),
    speed: document.querySelector('#lpVideo').playbackRate,
    preset: (document.querySelector('#lpEqPresets .chip.active') || {}).textContent || '',
  }));
  const set = async (gain, bal, speed) => {
    await p.evaluate(([g, b, s]) => {
      const gi = document.getElementById('lpGain'); gi.value = String(g); gi.dispatchEvent(new Event('input', { bubbles: true }));
      const bi = document.getElementById('lpBal'); bi.value = String(b); bi.dispatchEvent(new Event('input', { bubbles: true }));
      document.querySelector('#lpVideo').playbackRate = s;
    }, [gain, bal, speed]);
    await p.waitForTimeout(250);
  };
  const press = async (k) => {
    await p.evaluate(() => { document.activeElement && document.activeElement.blur && document.activeElement.blur(); });
    await p.keyboard.press(k);
    await p.waitForTimeout(280);
    return read();
  };

  await set(200, 40, 1.75);
  const star = await press('*');
  assert.equal(star.gain, 100, '* puts the volume boost back to 100%: ' + JSON.stringify(star));
  assert.equal(star.bal, 40, 'and leaves the balance where it was: ' + JSON.stringify(star));

  await set(200, 40, 1.75);
  const tilde = await press('~');
  assert.equal(tilde.bal, 0, '~ puts the balance back to the centre: ' + JSON.stringify(tilde));
  assert.equal(tilde.gain, 200, 'and leaves the boost where it was: ' + JSON.stringify(tilde));

  await set(200, 40, 1.75);
  const f3 = await press('F3');
  assert.equal(f3.bal, 30, 'F3 moves the balance left: ' + JSON.stringify(f3));

  await set(200, 40, 1.75);
  const f4 = await press('F4');
  assert.equal(f4.bal, 50, 'F4 moves it right: ' + JSON.stringify(f4));

  await set(200, 40, 1.75);
  await press('?');
  const f10 = await press('F10');
  assert.equal(f10.gain, 100, 'F10 puts the boost back to normal: ' + JSON.stringify(f10));
  assert.equal(f10.bal, 0, 'and the balance to the centre: ' + JSON.stringify(f10));
  assert.equal(f10.preset, 'Flat', 'and the equalizer back to Flat: ' + JSON.stringify(f10));

  await set(200, 40, 1.75);
  const bs = await press('Backslash');
  assert.equal(bs.speed, 1, '\\ puts playback speed back to 1x: ' + JSON.stringify(bs));

  console.log('Round 8114 documented sound keys: six sheet rows, each measured against the control it moves');
});
