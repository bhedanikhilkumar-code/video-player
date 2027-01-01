// Run with: node tests/round12886-lane13-the-rush-speed-reaches-every-sentence.test.cjs
//
// Round 12886 (lane 13): the Speed card lets a person rush at 1.5x, 2x or 3x, and the Hold chip's own label follows
// that choice ("Hold: 3x"). Three sentences did not: the gestures card said "Press and hold the pad for 2x speed",
// the Hold chip's hint said "Press and hold to rush at 2x", and the pad's screen-reader label said "Press and hold
// for 2x speed". Measured on the tip: choose 3x, and all three still say 2x while the chip beside them says 3x.
const assert = require('node:assert/strict');
process.chdir(require('node:path').join(__dirname, '..'));
const fake = require('./fake-player-iframe.cjs');

require('./round538-harness.cjs')(async ({ p, boot }) => {
  const thrown = [];
  p.on('pageerror', (e) => thrown.push(String(e.message).split('\n')[0].slice(0, 160)));
  await p.setViewportSize({ width: 1280, height: 900 });
  await boot();
  await p.waitForTimeout(1500);
  // Both sentences live inside #controls, which is hidden until a video is open - a
  // measurement that skips this reads zero height and calls a visible sentence hidden.
  await fake.install(p);
  await p.evaluate(() => { const i = document.querySelector('#url, #linkInput, input[type="url"]'); i.value = 'https://www.youtube.com/watch?v=dQw4w9WgXcQ'; i.dispatchEvent(new Event('input', { bubbles: true })); });
  await p.locator('#loadBtn, #load, button:has-text("Load video")').first().click();
  await fake.waitForCommand(p, 'setVolume', 20000);
  await p.waitForTimeout(1200);

  // The cards that hold these sentences are collapsed until a person opens them.
  await p.evaluate(() => {
    ['gpHoldHint', 'hold2xBtn', 'hold2xHint'].forEach((id) => {
      const e = document.getElementById(id);
      const sec = e && e.closest('section');
      if (sec && window.vpExpandSection) window.vpExpandSection(sec.id);
    });
  });
  await p.waitForTimeout(400);

  const read = () => p.evaluate(() => {
    const t = (id) => { const e = document.getElementById(id); return e ? (e.textContent || '').replace(/\s+/g, ' ').trim() : 'ABSENT'; };
    const vis = (id) => { const e = document.getElementById(id); if (!e) return false; const b = e.getBoundingClientRect(); return !e.hidden && b.height > 0; };
    const pad = document.getElementById('gesturePad');
    return { hint: t('gpHoldHint'), hintShown: vis('gpHoldHint'),
      holdBtn: t('hold2xBtn'), holdShown: vis('hold2xBtn'),
      holdHint: t('hold2xHint'), holdHintShown: vis('hold2xHint'),
      aria: pad ? (pad.getAttribute('aria-label') || '') : 'ABSENT',
      chips: [...document.querySelectorAll('#rushSpeedChips .chip')].map((c) => c.dataset.value + (c.classList.contains('active') ? '*' : '')) };
  });

  const before = await read();
  assert.deepEqual(before.chips.length, 3, 'premise: the Speed card offers three rush speeds: ' + JSON.stringify(before.chips));
  assert.equal(before.chips.includes('2*'), true, 'premise: and starts at 2x: ' + JSON.stringify(before.chips));
  assert.equal(before.hintShown, true, 'premise: the pad sentence is on screen with its card open');
  assert.equal(before.holdShown, true, 'premise: the Hold chip is on screen');
  assert.equal(before.holdHintShown, true, 'premise: and so is its hint');
  assert.match(before.hint, /2x/, 'premise: the pad sentence names 2x at the default: ' + before.hint);

  const clicked = await p.evaluate(() => {
    const c = [...document.querySelectorAll('#rushSpeedChips .chip')].find((x) => x.dataset.value === '3');
    if (!c) return false;
    c.click();
    return true;
  });
  assert.equal(clicked, true, 'premise: the 3x chip is there to press');
  await p.waitForTimeout(600);

  const after = await read();
  assert.deepEqual(after.chips.includes('3*'), true, 'premise: the chip the person pressed is the active one: ' + JSON.stringify(after.chips));
  assert.match(after.holdBtn, /3x/, 'premise: and the Hold chip says what it will do: ' + after.holdBtn);

  assert.match(after.hint, /3x/, 'the pad sentence names the speed the pad now rushes at, not the one it used to: ' + after.hint);
  assert.ok(!/2x/.test(after.hint), 'and it no longer says 2x: ' + after.hint);
  assert.match(after.holdHint, /3x/, 'the Hold chip hint names the speed it now rushes at: ' + after.holdHint);
  assert.ok(!/2x/.test(after.holdHint), 'and it no longer says 2x: ' + after.holdHint);
  assert.match(after.aria, /for 3x speed/, 'the pad tells a screen reader the speed it now rushes at: ' + after.aria.slice(-160));
  assert.ok(!/for 2x speed/.test(after.aria), 'and no longer says 2x: ' + after.aria.slice(-160));

  assert.deepEqual(thrown, [], 'the page threw nothing: ' + thrown.join(' | '));
  console.log('PASS choosing 3x reaches the pad sentence, the Hold hint and the pad label: ' + JSON.stringify([after.hint, after.holdHint]));
}).catch((e) => { console.error(e); process.exitCode = 1; });
