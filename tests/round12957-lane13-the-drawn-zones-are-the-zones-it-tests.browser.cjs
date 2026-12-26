// Run with: node tests/round12957-lane13-the-drawn-zones-are-the-zones-it-tests.test.cjs
//
// Round 12957 (lane 13): the pad draws two panels for its double-tap zones, but 35% of the pad wide, while the code treats
// everything left of the middle as left and everything right as right. Measured on the landed tree: the left panel's
// inner edge sits at 35% of the pad, and a double-tap at 42% - visibly in the open middle - answers "-10s".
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
  await p.locator('#loadBtn').first().click();
  await fake.waitForCommand(p, 'setVolume', 20000);
  await p.waitForTimeout(1200);

  const geo = () => p.evaluate(() => {
    const pad = document.getElementById('gesturePad');
    const r = pad.getBoundingClientRect();
    const b = getComputedStyle(pad, '::before'), a = getComputedStyle(pad, '::after');
    return { padX: r.x, padW: r.width, mid: r.x + r.width / 2,
      leftEnd: r.x + parseFloat(b.left) + parseFloat(b.width),
      rightStart: r.x + r.width - parseFloat(a.right) - parseFloat(a.width) };
  });
  const tapAt = async (frac) => {
    await p.evaluate((f) => {
      const pad = document.getElementById('gesturePad'); const r = pad.getBoundingClientRect();
      const x = r.left + r.width * f, y = r.top + r.height / 2;
      const d = () => pad.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, pointerId: 11, pointerType: 'touch', clientX: x, clientY: y }));
      const u = () => pad.dispatchEvent(new PointerEvent('pointerup', { bubbles: true, pointerId: 11, pointerType: 'touch', clientX: x, clientY: y }));
      d(); u(); setTimeout(() => { d(); u(); }, 60);
    }, frac);
    await p.waitForTimeout(320);
    return p.evaluate(() => document.getElementById('gpFlash').textContent);
  };

  const g = await geo();
  assert.ok(g.padW > 300, 'premise: the pad is on screen and wide: ' + Math.round(g.padW) + 'px');
  assert.ok(Math.abs(g.leftEnd - g.mid) <= 8, 'the left panel ends at the middle the pad splits on: it ends at ' + Math.round(g.leftEnd) + ', the middle is ' + Math.round(g.mid));
  assert.ok(Math.abs(g.rightStart - g.mid) <= 8, 'and the right panel starts there: it starts at ' + Math.round(g.rightStart) + ', the middle is ' + Math.round(g.mid));

  const x42 = g.padX + g.padW * 0.42;
  assert.ok(x42 <= g.leftEnd, 'premise: a tap at 42% falls inside the left panel now: x ' + Math.round(x42) + ', panel ends ' + Math.round(g.leftEnd));
  assert.match(await tapAt(0.42), /^-10s$/, 'and the pad skips back there, which is what the panel says it does');
  await p.waitForTimeout(500);
  const x58 = g.padX + g.padW * 0.58;
  assert.ok(x58 >= g.rightStart, 'premise: a tap at 58% falls inside the right panel: x ' + Math.round(x58) + ', panel starts ' + Math.round(g.rightStart));
  assert.match(await tapAt(0.58), /^\+10s$/, 'and the pad skips forward there');

  assert.deepEqual(thrown, [], 'the page threw nothing: ' + thrown.join(' | '));
  console.log('PASS the drawn zones meet at the middle (' + Math.round(g.leftEnd) + ' / ' + Math.round(g.mid) + ') and the taps agree with them');
}).catch((e) => { console.error(e); process.exitCode = 1; });
