// Round 9856 (timers lane): the "unless" half of the stall watch's promise. Round 9855 pinned the ladder - reload once,
// drop the quality once on a repeat stall, then leave it. The chip's own help text adds the exception: the drop is
// skipped "unless Quality lock or Data saver is on, or it is already at 240p". That half had never been measured, and it
// is the half where being wrong costs a person something they explicitly asked for: their locked quality.
// Measured on the tip with Quality lock on: the first stall still reloads and says "Buffering for a long time - reloading
// the video once...", the second stall says nothing at all, the third says nothing, and the stored quality stays auto.
// Nothing was false; this is the guard for the exception.
// Run: NODE_PATH=/tmp/vp-test-tools/node_modules node tests/round9856-a-quality-lock-stops-the-stall-drop.browser.cjs
const assert = require('node:assert/strict');
const path = require('node:path');
const harness = require('./round538-harness.cjs');
const fake = require('./fake-player-iframe.cjs');
process.chdir(path.join(__dirname, '..'));

(async () => {
  await harness(async ({ p }) => {
    // the person has locked their quality
    await p.evaluate(() => { const pr = JSON.parse(localStorage.getItem('vp-prefs.v1') || '{}'); pr.qualityLock = true; localStorage.setItem('vp-prefs.v1', JSON.stringify(pr)); });
    await p.reload({ waitUntil: 'domcontentloaded' });
    await p.waitForTimeout(1500);
    await fake.install(p);
    await p.evaluate(() => {
      const inp = document.querySelector('#url, #linkInput, input[type="url"]');
      inp.value = 'https://www.youtube.com/watch?v=dQw4w9WgXcQ';
      inp.dispatchEvent(new Event('input', { bubbles: true }));
    });
    await p.locator('#loadBtn, #load, button:has-text("Load video")').first().click();
    await p.waitForFunction(() => [...document.querySelectorAll('iframe')].some((f) => /youtube/.test(f.src)), null, { timeout: 30000 });
    assert.ok(await fake.waitForCommand(p, 'setVolume', 15000), 'the app is talking to the player');

    await p.evaluate(() => {
      window.__said = [];
      setInterval(() => {
        const t = document.getElementById('vpToast');
        const txt = t ? (t.textContent || '').replace(/\s+/g, ' ').trim() : '';
        if (txt && (!window.__said.length || window.__said[window.__said.length - 1] !== txt)) window.__said.push(txt);
      }, 80);
    });
    await p.waitForTimeout(1200);
    const lock = await p.evaluate(() => { try { return JSON.parse(localStorage.getItem('vp-prefs.v1')).qualityLock; } catch (e) { return 'unreadable'; } });
    assert.equal(lock, true, 'the quality lock is on for this run (' + lock + ')');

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
    assert.ok(first.some((x) => /Buffering for a long time - reloading the video once/.test(x)), 'the first stall still reloads once (' + JSON.stringify(first) + ')');
    assert.equal(await quality(), 'auto', 'and the quality it is locked to is untouched');

    const second = await stallOnce();
    assert.deepEqual(second, [], 'the repeat stall drops nothing while the quality is locked, and says nothing (' + JSON.stringify(second) + ')');
    const third = await stallOnce();
    assert.deepEqual(third, [], 'and a third stays silent too (' + JSON.stringify(third) + ')');
    assert.equal(await quality(), 'auto', 'the locked quality is still what it was');

    console.log('PASS a quality lock stops the stall drop: the reload still happens, the drop never does, and the app says nothing it did not do');
  });
})().catch((e) => { console.error('FAIL ' + String(e.message || e).split('\n')[0]); process.exit(1); });
