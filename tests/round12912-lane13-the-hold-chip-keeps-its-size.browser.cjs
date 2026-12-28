// Run with: node tests/round12912-lane13-the-hold-chip-keeps-its-size.test.cjs
//
// Round 12912 (lane 13): pressing and holding the "Hold: 2x" chip changed its label to "Rushing at 2x - let go to return",
// which is 119px wider - measured on the landed tree, 103px at rest and 222px held, and the chip wrapped onto a second
// line under the finger. The sentence now goes to the hint line below the row, which moves nothing, and the chip shows
// the rush with a fill and a press instead.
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
  await p.evaluate(() => { const b = document.getElementById('hold2xBtn'); const sec = b && b.closest('section'); if (sec && window.vpExpandSection) window.vpExpandSection(sec.id); });
  await p.waitForTimeout(400);

  const read = () => p.evaluate(() => {
    const b = document.getElementById('hold2xBtn'), h = document.getElementById('hold2xHint');
    const r = b ? b.getBoundingClientRect() : null;
    const cs = b ? getComputedStyle(b) : null;
    return { text: b ? b.textContent : '', w: b ? b.offsetWidth : 0, h: b ? b.offsetHeight : 0, rw: r ? Math.round(r.width) : 0,
      cls: b ? b.className : '', transform: cs ? cs.transform : '', bg: cs ? cs.backgroundImage.slice(0, 60) : '',
      hint: h ? h.textContent : '', hintShown: !!(h && !h.hidden && h.getBoundingClientRect().height > 0) };
  });

  const rest = await read();
  assert.match(rest.text, /Hold: \d(\.\d)?x/, 'premise: the Hold chip is on screen at rest: ' + rest.text);
  assert.equal(rest.hintShown, true, 'premise: and its hint is on screen');
  assert.match(rest.hint, /Press and hold to rush at/, 'premise: the hint says what the chip does: ' + rest.hint);

  await p.evaluate(() => { document.getElementById('hold2xBtn').dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, pointerId: 1, pointerType: 'touch' })); });
  await p.waitForTimeout(300);
  const held = await read();
  assert.match(held.cls, /active/, 'premise: the chip is in its pressed state: ' + held.cls);

  assert.equal(held.w, rest.w, 'pressing the chip does not change its layout size: ' + rest.w + 'px at rest, ' + held.w + 'px held');
  assert.equal(held.h, rest.h, 'and its layout height is the same: ' + rest.h + 'px at rest, ' + held.h + 'px held');
  assert.match(held.hint, /Rushing at \d(\.\d)?x - let go to return/, 'the rushing sentence is in the hint line, which does not move the row: ' + held.hint);
  assert.match(held.cls, /rushing/, 'and the chip says it is rushing with its own state: ' + held.cls);
  assert.match(held.transform, /matrix\(0\.97/, 'the press is drawn on the chip itself: ' + held.transform);
  assert.ok(/gradient/.test(held.bg), 'with a fill behind the label: ' + held.bg);

  await p.evaluate(() => { document.dispatchEvent(new PointerEvent('pointerup', { bubbles: true, pointerId: 1, pointerType: 'touch' })); });
  await p.waitForTimeout(300);
  const off = await read();
  assert.equal(off.w, rest.w, 'and it is the same size again once released: ' + off.w);
  assert.match(off.hint, /Press and hold to rush at/, 'the hint goes back to what the chip does: ' + off.hint);
  assert.ok(!/rushing/.test(off.cls), 'and the rushing state is gone: ' + off.cls);

  assert.deepEqual(thrown, [], 'the page threw nothing: ' + thrown.join(' | '));
  console.log('PASS the Hold chip holds ' + rest.w + 'px layout wide pressed and released, drawn at ' + held.rw + 'px while pressed, and the rush sentence sits in the hint');
}).catch((e) => { console.error(e); process.exitCode = 1; });
