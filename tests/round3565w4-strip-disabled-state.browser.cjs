/* Round 3565: with nothing loaded the strip announced "0:00 / 0:00" - a screen reader reading out a
   zero-length track, which is honest but useless. It says it is unavailable instead: aria-disabled, no
   valuetext, valuenow and valuemax at 0, still focusable. The moment a source loads, the disabled state
   comes off and the values come from the real duration. Three states are proved in one run: nothing
   loaded, loaded, and back to nothing loaded. */
const assert = require('node:assert/strict');
require('./round445-harness.cjs')(async ({ p, c, errors }) => {
  // the embed reports a duration only for the id ending in B, so the three states are chosen by the link
  await c.route('**youtube-nocookie.com/embed/**', route => {
    const id = new URL(route.request().url()).pathname.split('/').pop() || '';
    const dur = /B$/.test(id) ? 100 : 0;
    route.fulfill({ status: 200, contentType: 'text/html',
      body: '<script>var n=0,t=setInterval(function(){'
        + 'parent.postMessage(JSON.stringify({event:"onReady"}),"*");'
        + 'parent.postMessage(JSON.stringify({event:"infoDelivery",info:{currentTime:' + (dur ? 10 : 0) + ',duration:' + dur + '}}),"*");'
        // six reports then stop: a mock that keeps posting currentTime would overwrite the seek this
        // test makes, which is the mock talking, not the app
        + 'if(++n>=6)clearInterval(t);},300);</script>' });
  });
  async function dock() {
    for (let i = 0; i < 30; i++) {
      await p.evaluate(() => window.scrollBy(0, 400));
      await p.waitForTimeout(100);
      if (await p.evaluate(() => document.getElementById('playerDock').classList.contains('is-mini'))) return true;
    }
    return false;
  }
  async function load(id) {
    await p.fill('#linkInput', 'https://www.youtube.com/watch?v=' + id);
    await p.click('#loadBtn');
    await p.waitForTimeout(1200);
  }
  const read = () => p.evaluate(() => {
    const b = document.getElementById('miniBar');
    return { disabled: b.getAttribute('aria-disabled'), now: b.getAttribute('aria-valuenow'), max: b.getAttribute('aria-valuemax'),
      text: b.getAttribute('aria-valuetext'), tabIndex: b.tabIndex, focusable: (b.focus(), document.activeElement === b),
      seek: Number(document.getElementById('seek').value) };
  });
  await p.setViewportSize({ width: 844, height: 390 });

  // state 1: nothing loaded
  await load('aaaaaaaaaaA');
  assert.ok(await dock(), 'the dock opens with nothing loaded');
  await p.waitForTimeout(600);
  const none = await read();
  console.log('NONE ' + JSON.stringify(none));
  assert.equal(none.disabled, 'true', 'nothing loaded: the strip says it is unavailable');
  assert.equal(none.text, null, 'nothing loaded: it does not announce a zero-length track (' + none.text + ')');
  assert.equal(none.now, '0'); assert.equal(none.max, '0');
  assert.equal(none.tabIndex, 0, 'and it stays in the tab order');
  assert.equal(none.focusable, true, 'and it can take focus');
  await p.keyboard.press('ArrowRight');
  await p.waitForTimeout(250);
  const afterArrow = await read();
  assert.equal(afterArrow.now, '0', 'an arrow does not move a disabled strip');

  // state 2: a source with a real duration
  await load('aaaaaaaaaaB');
  await p.waitForTimeout(800);
  assert.ok(await dock(), 'the dock is back after the load');
  await p.waitForTimeout(500);
  const loaded = await read();
  console.log('LOADED ' + JSON.stringify(loaded));
  assert.equal(loaded.disabled, null, 'loaded: the disabled state is gone');
  assert.equal(loaded.max, '100', 'loaded: the value range is back');
  assert.ok(/^\d+:\d\d \/ \d+:\d\d$/.test(loaded.text || ''), 'loaded: it reads as a time pair (' + loaded.text + ')');
  await p.evaluate(() => document.getElementById('miniBar').focus());
  await p.keyboard.press('ArrowRight');
  await p.waitForTimeout(300);
  const moved = await read();
  assert.ok(Number(moved.now) > Number(loaded.now), 'loaded: an arrow seeks again (' + loaded.now + ' -> ' + moved.now + ')');

  // state 3: back to nothing loaded
  await load('aaaaaaaaaaC');
  await p.waitForTimeout(500);
  assert.ok(await dock(), 'the dock is back after the third load');
  await p.waitForTimeout(400);
  const back = await read();
  console.log('BACK ' + JSON.stringify(back));
  assert.equal(back.disabled, 'true', 'back to nothing loaded: unavailable again');
  assert.equal(back.text, null, 'back to nothing loaded: no time pair is announced');
  assert.equal(back.max, '0');
  assert.deepEqual(errors, []);
  console.log('PASS 3565: the strip is unavailable with nothing loaded, live with a source, and unavailable again after');
});
