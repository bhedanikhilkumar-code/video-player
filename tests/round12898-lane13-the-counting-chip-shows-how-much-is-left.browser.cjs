// Run with: node tests/round12898-lane13-the-counting-chip-shows-how-much-is-left.test.cjs
//
// Round 12898 (lane 13): the mute-break chip counts the seconds down in text alone ("Sound back in 58s"), so how much of the
// wait is left has to be read off a number, the digits are proportional so the label shifts each second, and the chip
// shrinks as the number does, moving the row. The chip now drains a fill behind its label and keeps the width it started
// with. Measured on the tip before the change: 131px wide at 60s, font-variant-numeric normal, one background layer.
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
  await p.evaluate(() => { const s = document.getElementById('muteBreakChips'); const sec = s && s.closest('section'); if (sec && window.vpExpandSection) window.vpExpandSection(sec.id); });
  await p.waitForTimeout(400);

  const read = () => p.evaluate(() => {
    const box = document.getElementById('muteBreakChips');
    const chips = box ? [...box.querySelectorAll('.chip')] : [];
    const act = chips.find((c) => /Sound back/.test(c.textContent));
    const cs = act ? getComputedStyle(act) : null;
    const r = act ? act.getBoundingClientRect() : null;
    return { count: chips.length, label: act ? act.textContent : 'none',
      w: r ? Math.round(r.width) : 0, h: r ? Math.round(r.height) : 0,
      fill: act ? act.style.getPropertyValue('--mbrFill').trim() : '',
      minW: cs ? cs.minWidth : '', nums: cs ? cs.fontVariantNumeric : '',
      layers: cs ? cs.backgroundImage.split('gradient').length - 1 : 0,
      bgImage: cs ? cs.backgroundImage.slice(0, 90) : '' };
  });

  const idle = await read();
  assert.equal(idle.count, 3, 'premise: the Sound card offers three mute lengths: ' + idle.count);
  assert.equal(idle.label, 'none', 'premise: and none is counting before one is pressed');

  await p.evaluate(() => { const c = [...document.querySelectorAll('#muteBreakChips .chip')].find((x) => /60/.test(x.textContent)); if (c) c.click(); });
  await p.waitForTimeout(350);
  const t0 = await read();
  assert.match(t0.label, /Sound back in 60s|Sound back in 59s/, 'premise: the chip is counting down: ' + t0.label);
  assert.equal(t0.h, 46, 'premise: it is on screen at its full height: ' + t0.h);
  await p.waitForTimeout(2200);
  const t1 = await read();
  assert.notEqual(t0.label, t1.label, 'premise: and the number moved in those two seconds: ' + t0.label + ' -> ' + t1.label);

  assert.equal(t0.nums, 'tabular-nums', 'the counting digits sit in a fixed box, so the label does not shift each second: ' + t0.nums);
  assert.equal(t0.w, t1.w, 'the chip keeps its width while it counts, so the row does not move: ' + t0.w + ' then ' + t1.w);
  assert.match(t0.minW, /^\d+(\.\d+)?px$/, 'premise: the width is held by a min-width the chip set for itself: ' + t0.minW);
  assert.ok(parseFloat(t0.fill) > parseFloat(t1.fill), 'the fill drains as the seconds go: ' + t0.fill + ' -> ' + t1.fill);
  assert.ok(parseFloat(t0.fill) <= 100 && parseFloat(t1.fill) > 0, 'and it starts at the whole chip and never runs past it: ' + t0.fill + ' -> ' + t1.fill);
  assert.ok(t0.layers >= 1, 'the fill is drawn as the chip image over its own background colour: ' + t0.layers + ' layers, ' + t0.bgImage);

  // and the chip goes back to its plain self when the sound returns
  await p.evaluate(() => { const c = [...document.querySelectorAll('#muteBreakChips .chip')].find((x) => /Sound back/.test(x.textContent)); if (c) c.click(); });
  await p.waitForTimeout(600);
  const after = await read();
  assert.equal(after.fill, '', 'the fill is gone once the break ends: ' + after.fill);
  assert.equal(after.minW, '', 'and so is the held width: ' + after.minW);

  assert.deepEqual(thrown, [], 'the page threw nothing: ' + thrown.join(' | '));
  console.log('PASS the counting chip drains ' + t0.fill + ' -> ' + t1.fill + ' at ' + t0.w + 'px wide, ' + t0.layers + ' background layers');
}).catch((e) => { console.error(e); process.exitCode = 1; });
