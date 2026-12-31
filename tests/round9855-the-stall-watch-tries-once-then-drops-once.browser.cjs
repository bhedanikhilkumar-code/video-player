// Round 9855 (timers lane): the stall watch's whole promise, measured for the first time.
// The app's own comment and the chip's help text say: a video stuck buffering for 20 seconds is reloaded once, at the same
// position; if it stalls again the quality drops one step and it tries once more; a third stall is left for the viewer, so a
// dead video cannot loop reloads all night. Round 8559 left this open - the fake could report buffering but the reload never
// came, and it said so rather than claim the watch worked. With the fake able to report state 3 and the clock stepped past
// the arm, the watch does fire, and the whole ladder is here.
// Measured on the tip: stall one - "Buffering for a long time - reloading the video once..." with the stored quality still
// auto; stall two - "Still buffering - quality lowered once to 480p to keep it playing." and the stored quality is 480p;
// stalls three and four - nothing at all, and the quality stays where it dropped to.
// Run: NODE_PATH=/tmp/vp-test-tools/node_modules node tests/round9855-the-stall-watch-tries-once-then-drops-once.browser.cjs
const assert = require('node:assert/strict');
const path = require('node:path');
const harness = require('./round538-harness.cjs');
const fake = require('./fake-player-iframe.cjs');
process.chdir(path.join(__dirname, '..'));

(async () => {
  await harness(async ({ p }) => {
    await fake.install(p);
    await p.evaluate(() => {
      const inp = document.querySelector('#url, #linkInput, input[type="url"]');
      inp.value = 'https://www.youtube.com/watch?v=dQw4w9WgXcQ';
      inp.dispatchEvent(new Event('input', { bubbles: true }));
    });
    await p.locator('#loadBtn, #load, button:has-text("Load video")').first().click();
    await p.waitForFunction(() => [...document.querySelectorAll('iframe')].some((f) => /youtube/.test(f.src)), null, { timeout: 30000 });
    assert.ok(await fake.waitForCommand(p, 'setVolume', 15000), 'the handshake works, so the app is talking to the player');

    // every sentence the app says, in order, so a repeated one is visible as a repeat and a missing one as silence
    await p.evaluate(() => {
      window.__said = [];
      setInterval(() => {
        const t = document.getElementById('vpToast');
        const txt = t ? (t.textContent || '').replace(/\s+/g, ' ').trim() : '';
        if (txt && (!window.__said.length || window.__said[window.__said.length - 1] !== txt)) window.__said.push(txt);
      }, 80);
    });
    await p.waitForTimeout(1200);
    const chip = await p.evaluate(() => { const b = document.getElementById('wdBtn295'); return b ? b.textContent : null; });
    assert.match(String(chip), /Stall watch: on/, 'the watch is on by default (' + chip + ')');

    // the clock is stepped rather than waited on: the watch needs 20 s of buffering and ticks every 5 s
    await p.evaluate(() => { window.__off = 0; const real = Date.now; Date.now = () => real() + window.__off; });
    const said = () => p.evaluate(() => window.__said.slice());
    const quality = () => p.evaluate(() => { try { return JSON.parse(localStorage.getItem('vp-prefs.v1') || '{}').quality || null; } catch (e) { return null; } });
    const stallOnce = async () => {
      const before = (await said()).length;
      await fake.buffering(p, true);
      await p.waitForTimeout(600);
      await p.evaluate(() => { window.__off += 25000; });
      await p.waitForTimeout(6500);
      return (await said()).slice(before);
    };

    const first = await stallOnce();
    assert.ok(first.some((x) => /Buffering for a long time - reloading the video once/.test(x)), 'the first stall reloads once and says so (' + JSON.stringify(first) + ')');
    assert.equal(await quality(), 'auto', 'and it has not touched the quality yet');

    const second = await stallOnce();
    assert.ok(second.some((x) => /Still buffering - quality lowered once to 480p/.test(x)), 'the second stall drops the quality one step and names it (' + JSON.stringify(second) + ')');
    assert.equal(await quality(), 'large', 'and the stored quality really is 480p');

    const third = await stallOnce();
    assert.deepEqual(third, [], 'a third stall is left for the viewer - the app says nothing (' + JSON.stringify(third) + ')');
    const fourth = await stallOnce();
    assert.deepEqual(fourth, [], 'and a fourth stays silent too, so a dead video cannot loop reloads (' + JSON.stringify(fourth) + ')');
    assert.equal(await quality(), 'large', 'and the quality stays where it dropped to');

    console.log('PASS the stall watch reloads once, drops the quality once on a repeat stall, and then leaves it to the viewer');
  });
})().catch((e) => { console.error('FAIL ' + String(e.message || e).split('\n')[0]); process.exit(1); });
