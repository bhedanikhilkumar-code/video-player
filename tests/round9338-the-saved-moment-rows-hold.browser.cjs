// Round 9338: sc12 ", / . with a link open: previous / next saved moment".
//
// The stub reports the time, so it can also move the clock: a second infoDelivery puts the app at a later second, and a
// second moment can be saved there. Then the two keys are read from the time the app lands on - 3:00 back to 2:30, back
// to 1:01, forward to 2:30 again - not from a note, because the note queue shows one note at a time.
const assert = require('node:assert/strict');
const { stubYouTube } = require('./youtube-stub-9332.cjs');

require('./round538-harness.cjs')(async ({ p, boot }) => {
  await boot();
  await p.setViewportSize({ width: 390, height: 844 });
  await boot();
  await p.evaluate(() => {
    const li = document.getElementById('linkInput');
    li.value = 'https://www.youtube.com/watch?v=dQw4w9WgXcQ';
    document.getElementById('loadBtn').click();
  });
  await stubYouTube(p, { currentTime: 60, duration: 200 });

  const moveTo = async (t) => p.evaluate(async (t) => {
    const f = document.querySelector('iframe[src*="youtube"]');
    const origin = new URL(f.src).origin;
    window.dispatchEvent(new MessageEvent('message', {
      origin, source: f.contentWindow, data: JSON.stringify({ event: 'infoDelivery', info: { currentTime: t, duration: 200, playerState: 1 } }),
    }));
    await new Promise((r) => setTimeout(r, 500));
  }, t);
  const saveMoment = async (name) => {
    await p.evaluate(() => { if (document.activeElement && document.activeElement.blur) document.activeElement.blur(); });
    await p.keyboard.press('s');
    await p.waitForTimeout(700);
    await p.evaluate((n) => {
      const i = document.querySelector('.vp-ask-in');
      if (i) i.value = n;
      const b = [...document.querySelectorAll('#vpAskBg button')];
      if (b.length) b[b.length - 1].click();
    }, name);
    await p.waitForTimeout(800);
  };
  const label = () => p.evaluate(() => (document.getElementById('timeLabel') || {}).textContent);
  const press = async (k) => {
    await p.evaluate(() => { if (document.activeElement && document.activeElement.blur) document.activeElement.blur(); });
    await p.keyboard.press(k);
  };
  const waitForLabel = async (re, tries = 10) => {
    let l = await label();
    for (let i = 0; i < tries && !re.test(l); i++) { await p.waitForTimeout(600); l = await label(); }
    return l;
  };

  await saveMoment('M1');
  await moveTo(150);
  await saveMoment('M2');
  await moveTo(180);
  const at3 = await label();
  assert.match(at3, /^3:00 /, 'the clock moved to 3:00 before the keys: ' + at3);

  await press('Comma');
  const back1 = await waitForLabel(/^2:30 /);
  assert.match(back1, /^2:30 /, ', went back to the moment at 2:30: ' + back1);

  await press('Comma');
  const back2 = await waitForLabel(/^1:0\d /);
  assert.match(back2, /^1:0\d /, ', again went back to the moment at 1:01: ' + back2);

  await press('Period');
  const fwd = await waitForLabel(/^2:30 /);
  assert.match(fwd, /^2:30 /, '. went forward to the next moment: ' + fwd);

  console.log('Round 9338: from ' + at3.trim() + ' , -> ' + back1.trim() + ' , -> ' + back2.trim() + ' . -> ' + fwd.trim());
  process.exit(0);
});
