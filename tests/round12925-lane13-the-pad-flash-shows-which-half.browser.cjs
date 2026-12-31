// Run with: node tests/round12925-lane13-the-pad-flash-shows-which-half.test.cjs
//
// Round 12925 (lane 13): double-tapping a side of the gesture pad washed the whole pad - the flash said "-10s" but nothing
// said which side took the tap, and with the left-handed layout the two sides do the opposite. The wash now covers the
// half that was tapped. Measured on the landed tree: the flash is exactly as wide as the pad before the change.
const assert = require('node:assert/strict');
process.chdir(require('node:path').join(__dirname, '..'));
const fake = require('./fake-player-iframe.cjs');

require('./round538-harness.cjs')(async ({ p, boot }) => {
  const thrown = [];
  p.on('pageerror', (e) => thrown.push(String(e.message).split('\n')[0].slice(0, 160)));
  await p.setViewportSize({ width: 1280, height: 900 });
  await boot();
  await p.waitForTimeout(1500);
  await fake.install(p);
  await p.evaluate(() => { const i = document.querySelector('#url, #linkInput, input[type="url"]'); i.value = 'https://www.youtube.com/watch?v=dQw4w9WgXcQ'; i.dispatchEvent(new Event('input', { bubbles: true })); });
  await p.locator('#loadBtn, #load, button:has-text("Load video")').first().click();
  await fake.waitForCommand(p, 'setVolume', 20000);
  await p.waitForTimeout(1200);

  const tap = (frac) => p.evaluate((f) => {
    const pad = document.getElementById('gesturePad');
    const r = pad.getBoundingClientRect();
    const x = r.left + r.width * f, y = r.top + r.height / 2;
    const down = () => pad.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, pointerId: 7, pointerType: 'touch', clientX: x, clientY: y }));
    const up = () => pad.dispatchEvent(new PointerEvent('pointerup', { bubbles: true, pointerId: 7, pointerType: 'touch', clientX: x, clientY: y }));
    down(); up();
    return new Promise((res) => setTimeout(() => { down(); up(); setTimeout(res, 300); }, 60));
  }, frac);

  const read = () => p.evaluate(() => {
    const pad = document.getElementById('gesturePad'), f = document.getElementById('gpFlash');
    const pr = pad.getBoundingClientRect(), fr = f.getBoundingClientRect();
    const cs = getComputedStyle(f);
    // Round 13141 (w2): the flash is .gp-flash.left{right:50%}, so its width is half of the box the 50% resolves in -
    // the pad's own padding box - not half of the pad's rounded border box. Measured here: pad 756, padding box 756,
    // flash 376; the slice's 372 was a box of a different width on a loaded machine, so the guard compares the same box.
    const ps = getComputedStyle(pad);
    return { pad: [Math.round(pr.x), Math.round(pr.width)], flash: [Math.round(fr.x), Math.round(fr.width)],
      box: [pad.clientWidth, parseFloat(ps.borderLeftWidth) || 0],
      cls: f.className, text: f.textContent, opacity: cs.opacity, transform: cs.transform, bg: cs.backgroundImage.slice(0, 40) };
  });

  await tap(0.15);
  const left = await read();
  assert.match(left.text, /^[-+]\d+s$/, 'premise: the flash says what the double-tap did: ' + left.text);
  assert.ok(parseFloat(left.opacity) > 0.5, 'premise: and it is showing: opacity ' + left.opacity);
  assert.match(left.cls, /left/, 'the flash covers the half that was tapped: ' + left.cls);
  assert.ok(Math.abs(left.flash[1] - left.box[0] / 2) <= 2, 'and it is half the pad\'s own box wide (the box the 50% resolves in), not the whole pad: flash ' + left.flash[1] + 'px, half of ' + left.box[0] + 'px');
  assert.ok(Math.abs(left.flash[0] - (left.pad[0] + left.box[1])) <= 2, 'on the left: flash starts at ' + left.flash[0] + ', the pad box at ' + (left.pad[0] + left.box[1]));

  await p.waitForTimeout(600);
  await tap(0.85);
  const right = await read();
  assert.match(right.cls, /right/, 'and a tap on the other side moves the wash there: ' + right.cls);
  assert.ok(Math.abs(right.flash[0] - (right.pad[0] + right.box[1] + right.box[0] / 2)) <= 2, 'starting at the middle of the pad\'s own box: flash ' + right.flash[0] + ', middle ' + Math.round(right.pad[0] + right.pad[1] / 2));
  assert.ok(!/left/.test(right.cls), 'and the left class is gone: ' + right.cls);

  assert.deepEqual(thrown, [], 'the page threw nothing: ' + thrown.join(' | '));
  console.log('PASS the pad flash covers ' + left.flash[1] + 'px of a ' + left.pad[1] + 'px pad on the tapped side: ' + JSON.stringify([left.cls, right.cls]));
}).catch((e) => { console.error(e); process.exitCode = 1; });
