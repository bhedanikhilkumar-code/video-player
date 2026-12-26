// Run with: node tests/round12939-lane13-the-gesture-status-line-waits-its-turn.test.cjs
//
// Round 12939 (lane 13): the line that says what a gesture did ("Back 10 seconds, now at 1:23.") is plain grey page text,
// and before any gesture it is still on screen as a 21px line of nothing. Measured on the landed tree: opacity 1 with no
// text, font-variant-numeric normal, no transition. It is a status pill now, and it stays out of the way until it has
// something to say, keeping its height so nothing moves.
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

  const read = () => p.evaluate(() => {
    const m = document.getElementById('gpMsg'), sec = m && m.closest('section');
    const mr = m ? m.getBoundingClientRect() : null, sr = sec ? sec.getBoundingClientRect() : null;
    const cs = m ? getComputedStyle(m) : null;
    return { text: m ? m.textContent : '', h: mr ? Math.round(mr.height) : 0, secH: sr ? Math.round(sr.height) : 0,
      opacity: cs ? cs.opacity : '', nums: cs ? cs.fontVariantNumeric : '', bg: cs ? cs.backgroundColor : '',
      transition: cs ? cs.transitionDuration : '', transform: cs ? cs.transform : '' };
  });

  const idle = await read();
  assert.equal(idle.text, '', 'premise: no gesture has been made, so the line has nothing to say: ' + JSON.stringify(idle.text));
  assert.ok(idle.h > 0, 'premise: and it still holds its place in the card: ' + idle.h + 'px');
  assert.ok(parseFloat(idle.opacity) < 0.1, 'the line is out of the way when it has nothing to say: opacity ' + idle.opacity);

  await p.evaluate(() => {
    const pad = document.getElementById('gesturePad'); const r = pad.getBoundingClientRect();
    const x = r.left + r.width * 0.15, y = r.top + r.height / 2;
    const d = () => pad.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, pointerId: 7, pointerType: 'touch', clientX: x, clientY: y }));
    const u = () => pad.dispatchEvent(new PointerEvent('pointerup', { bubbles: true, pointerId: 7, pointerType: 'touch', clientX: x, clientY: y }));
    d(); u(); setTimeout(() => { d(); u(); }, 60);
  });
  await p.waitForTimeout(450);

  const shown = await read();
  assert.match(shown.text, /Back|Forward/, 'premise: the gesture wrote a message: ' + shown.text);
  assert.ok(parseFloat(shown.opacity) > 0.9, 'and the line is showing it: opacity ' + shown.opacity);
  assert.equal(shown.nums, 'tabular-nums', 'the time in the message does not shift as the digits change: ' + shown.nums);
  assert.ok(!/rgba\(0, 0, 0, 0\)/.test(shown.bg), 'and it reads as a status on its own surface: ' + shown.bg);
  assert.ok(Math.abs(shown.secH - idle.secH) <= 2, 'the card does not move when the line appears: ' + idle.secH + 'px idle, ' + shown.secH + 'px with a message');
  assert.ok(Math.abs(shown.h - idle.h) <= 2, 'and the line keeps its own height: ' + idle.h + 'px idle, ' + shown.h + 'px with a message');

  assert.deepEqual(thrown, [], 'the page threw nothing: ' + thrown.join(' | '));
  console.log('PASS the status line is invisible with nothing to say (opacity ' + idle.opacity + ') and a pill when it speaks: ' + JSON.stringify(shown.text));
}).catch((e) => { console.error(e); process.exitCode = 1; });
