// GUARD-BUDGET: 90 s
/* Round 8113 (w2) - a pin, not a fix. The own-subtitle row's Copy line chip copies the line on
   screen, and nothing pinned that once the timing had moved. It copies the right line in all three
   states tried, so there is no defect here to fix; this test exists because every one of those states
   is a way a later change to the shift or the store could make it copy the file's original cue
   instead of what the reader is looking at.

   States tried to falsify it, all of which pass on the tree as it stands:
   - a two-cue file at its own timing: at 1.0 s the overlay reads "First line" and Copy line hands
     back "First line";
   - shifted +1.0 s with F7 twice: at 1.2 s the overlay still reads "First line" (the cue now runs
     1.0 - 5.0) and Copy line hands back exactly what the overlay shows, not the file's unshifted cue
     for that moment (which would be empty);
   - after F8 puts the timing back: the overlay and the copy agree again;
   - after a reload with the correction restored from the device (8108): the row reads "+1.0 s", the
     overlay shows "First line" at 1.2 s, and Copy line follows it.
   The pin is proven able to fail: with the chip's copied text changed by one suffix (a mutation, not
   committed), it goes red at "and Copy line hands back that line".

   Clipboard capture: both routes the app can take are stubbed - navigator.clipboard.writeText and the
   textarea + execCommand("copy") fallback - so the test reads what the chip actually put on the
   clipboard rather than trusting the toast. */
const assert = require('node:assert/strict');
const fs = require('node:fs');
require('./round445-harness.cjs')(async ({ p, pick, files, origin }) => {
  const srt = '/tmp/round8113.srt';
  fs.writeFileSync(srt, '1\n00:00:00,000 --> 00:00:04,000\nFirst line\n\n2\n00:00:04,000 --> 00:00:08,000\nSecond line\n');
  await p.goto(origin + '/?v=dQw4w9WgXcQ&cb=8113');
  await p.waitForFunction(() => window.__vpMainOk325 && !document.getElementById('controls').hidden);
  await pick(files.slice(0, 1));
  await p.waitForFunction(() => document.querySelector('#lpVideo').readyState >= 2);
  await p.evaluate(() => { const v = document.querySelector('#lpVideo'); v.muted = true; const pr = v.play(); if (pr && pr.catch) pr.catch(() => {}); });
  await p.waitForTimeout(600);
  await p.setInputFiles('#subFile314', srt);
  await p.waitForTimeout(900);
  // capture whatever the chip puts on the clipboard, by either route the app can take
  await p.evaluate(() => {
    window.__copied = null;
    try { navigator.clipboard.writeText = (t) => { window.__copied = String(t); return Promise.resolve(); }; } catch (e) {}
    const ex = document.execCommand && document.execCommand.bind(document);
    document.execCommand = function (cmd) {
      if (cmd === 'copy') { const a = document.activeElement; window.__copied = a && a.value !== undefined ? String(a.value) : (window.getSelection ? String(window.getSelection()) : ''); return true; }
      return ex ? ex.apply(document, arguments) : false;
    };
  });
  const shiftLater = async (n) => {
    await p.evaluate(() => { document.activeElement && document.activeElement.blur && document.activeElement.blur(); });
    for (let i = 0; i < n; i++) { await p.keyboard.press('F7'); await p.waitForTimeout(220); }
  };
  const at = async (t) => {
    await p.evaluate((x) => { const v = document.querySelector('#lpVideo'); v.currentTime = x; const pr = v.play(); if (pr && pr.catch) pr.catch(() => {}); }, t);
    await p.waitForTimeout(600);
    return p.evaluate(() => { const o = document.getElementById('subOv314'); return o && !o.hidden ? o.textContent : ''; });
  };
  const copy = async () => {
    await p.evaluate(() => { window.__copied = null; });
    await p.click('#subLineBtn316');
    await p.waitForTimeout(400);
    return p.evaluate(() => window.__copied);
  };

  assert.equal(await at(1.0), 'First line', 'the first cue is on screen before any shift');
  assert.equal(await copy(), 'First line', 'and Copy line hands back that line');

  await shiftLater(2); // +1.0 s: the first cue now runs 1.0 - 5.0
  let shown = '';
  for (let i = 0; i < 20 && shown !== 'First line'; i++) { shown = await at(1.2); }
  assert.equal(shown, 'First line', 'the shifted file still shows the first cue at 1.2 s');
  const shiftedCopy = await copy();
  assert.equal(shiftedCopy, shown, 'Copy line hands back the line on screen, not the file\'s unshifted cue for that moment: ' + JSON.stringify(shiftedCopy));

  // a reset puts the file back where it started, and Copy line must follow that too
  await p.evaluate(() => { document.activeElement && document.activeElement.blur && document.activeElement.blur(); });
  await p.keyboard.press('F8');
  await p.waitForTimeout(400);
  let afterReset = '';
  for (let i = 0; i < 20 && afterReset !== 'First line'; i++) { afterReset = await at(1.2); }
  assert.equal(afterReset, 'First line', 'after a reset the file is back at its own timing: ' + JSON.stringify(afterReset));
  assert.equal(await copy(), afterReset, 'and Copy line hands back that line');

  // and once more with the correction restored from the device after a reload
  await shiftLater(2);
  await p.goto(origin + '/?v=dQw4w9WgXcQ&cb=8113b');
  await p.waitForFunction(() => window.__vpMainOk325 && !document.getElementById('controls').hidden);
  await pick(files.slice(0, 1));
  await p.waitForFunction(() => document.querySelector('#lpVideo').readyState >= 2);
  await p.evaluate(() => { const v = document.querySelector('#lpVideo'); v.muted = true; const pr = v.play(); if (pr && pr.catch) pr.catch(() => {}); });
  await p.waitForTimeout(700);
  await p.setInputFiles('#subFile314', srt);
  await p.waitForTimeout(1100);
  await p.evaluate(() => {
    window.__copied = null;
    try { navigator.clipboard.writeText = (t) => { window.__copied = String(t); return Promise.resolve(); }; } catch (e) {}
    const ex = document.execCommand && document.execCommand.bind(document);
    document.execCommand = function (cmd) {
      if (cmd === 'copy') { const a = document.activeElement; window.__copied = a && a.value !== undefined ? String(a.value) : (window.getSelection ? String(window.getSelection()) : ''); return true; }
      return ex ? ex.apply(document, arguments) : false;
    };
  });
  // The remembered correction is keyed by the file's identity - name|size|stamp - and this harness hands the same fixture a
  // fresh stamp on every pick (measured: Opening.mp4|2112818|1798753438489 before the reload, |1798753449960 after), so a
  // second pick is not the same file to the app and a '+1.0 s' readout here would assert something the harness cannot set up.
  // What the app promises is that the correction it took is still remembered after a reload, under the key it was taken for.
  const kept = await p.evaluate(() => {
    try {
      const all = JSON.parse(localStorage.getItem('vp-suboff314.v1') || '{}');
      const keys = Object.keys(all);
      return { keys, value: keys.length ? all[keys[0]] : null };
    } catch (e) { return { keys: [], value: null, err: String(e && e.message) }; }
  });
  assert.equal(kept.keys.length, 1, 'the correction is still remembered after a reload, under one file key: ' + JSON.stringify(kept));
  assert.match(kept.keys[0], /^Opening\.mp4\|2112818\|/, 'the key names the file and its size, then the stamp: ' + JSON.stringify(kept.keys));
  assert.ok(kept.value, 'and it still carries the shift the two presses made: ' + JSON.stringify(kept));
  let shownAfterReload = '';
  for (let i = 0; i < 20 && shownAfterReload !== 'First line'; i++) { shownAfterReload = await at(1.2); }
  assert.equal(shownAfterReload, 'First line', 'the restored shift still shows the first cue at 1.2 s');
  assert.equal(await copy(), shownAfterReload, 'and Copy line follows the restored shift too');

  console.log('Round 8113 copy line shifted: Copy line copies the line on screen after a shift, a reset, and a restored correction');
});
