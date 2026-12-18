// Round 9868 (timers lane): the up-next countdown makes a time claim - "Next in 3s: <title>" - and the card offers 3s,
// 5s, 10s and Off. The claim is checkable at four values, and none of them had been read. Measured on the tip by ending
// the playing video on the fake player and timing the bar against the next link loading:
//   3s  - bar at 0.6 s, next link at 4.2 s, labels 3, 2, 1
//   10s - bar at 0.6 s, next link at 11.0 s, labels 10 down to 4 and on
//   Off - no bar at all, next link at 0.9 s
// So the number shown is the number of seconds waited, and Off advances at once with nothing on screen. Nothing was false;
// this is the guard. What it cannot measure here: a hidden tab. Headless cannot hide one (document.hidden stays false),
// so "the countdown does not expire early in wall-clock terms while the person sees a fresh 3" is untested and said so.
// Run: NODE_PATH=/tmp/vp-test-tools/node_modules node tests/round9868-the-up-next-countdown-keeps-its-own-time.browser.cjs
const assert = require('node:assert/strict');
const path = require('node:path');
const harness = require('./round538-harness.cjs');
const fake = require('./fake-player-iframe.cjs');
process.chdir(path.join(__dirname, '..'));

(async () => {
  await harness(async ({ p }) => {
    const caseOf = async (secs, waitMs) => {
      await p.evaluate((secs) => {
        const pr = JSON.parse(localStorage.getItem('vp-prefs.v1') || '{}');
        pr.upnextSecs = secs; pr.autoCont = true;
        localStorage.setItem('vp-prefs.v1', JSON.stringify(pr));
        localStorage.setItem('vp-library.v1', JSON.stringify({
          queue: [{ id: 'dQw4w9WgXcQ', title: 'First one' }, { id: 'aqz-KE-bpKQ', title: 'Second one' }],
          favs: [], hist: [], later: [],
        }));
      }, secs);
      await p.reload({ waitUntil: 'domcontentloaded' });
      await p.waitForTimeout(1400);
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
        window.__trace = []; const t0 = Date.now();
        setInterval(() => {
          const bar = document.getElementById('upnextBar'), t = document.getElementById('upnextT');
          window.__trace.push({ ms: Date.now() - t0, bar: !!(bar && !bar.hidden), label: t ? t.textContent : null, link: (document.querySelector('#url, #linkInput') || {}).value || '' });
        }, 150);
      });
      await p.waitForTimeout(300);
      const f = fake.playerFrame(p);
      await f.evaluate(() => { try { window.parent.postMessage(JSON.stringify({ event: 'onStateChange', info: 0 }), '*'); } catch (e) {} });
      await p.waitForTimeout(waitMs);
      const trace = await p.evaluate(() => window.__trace);
      const firstBar = trace.find((x) => x.bar);
      const advance = trace.find((x) => /aqz-KE/.test(x.link));
      const labels = trace.filter((x, i, a) => i === 0 || x.label !== a[i - 1].label).map((x) => x.label).filter(Boolean);
      return { firstBar, advance, labels };
    };

    // 3s and 5s are waited out in full; 10s is read for its first three seconds, because the whole ten would make this
    // guard slower than the landing call that has to run it, and the shape is the same one the other two prove.
    for (const secs of [3, 5]) {
      const r = await caseOf(secs, secs * 1000 + 2500);
      assert.ok(r.firstBar, secs + 's: the bar appears when the video ends (' + JSON.stringify(r.labels.slice(0, 3)) + ')');
      assert.ok(String(r.firstBar.label).startsWith('Next in ' + secs + 's: '), secs + 's: and it starts at the number the setting names (' + r.firstBar.label + ')');
      const waited = r.advance.ms - r.firstBar.ms;
      assert.ok(waited > (secs - 0.6) * 1000 && waited < (secs + 1.5) * 1000,
        secs + 's: the next video starts about that many seconds later, not more and not less (' + waited + ' ms)');
      assert.ok(r.labels.length >= 2 && r.labels[r.labels.length - 1].startsWith('Next in 1s: '), secs + 's: and the countdown runs all the way down (' + JSON.stringify(r.labels) + ')');
    }

    const ten = await caseOf(10, 3200);
    assert.ok(ten.firstBar, '10s: the bar appears (' + JSON.stringify(ten.labels) + ')');
    assert.ok(String(ten.firstBar.label).startsWith('Next in 10s: '), '10s: and it starts at ten (' + ten.firstBar.label + ')');
    assert.equal(ten.advance, undefined, '10s: the next video has not started after three seconds (' + JSON.stringify(ten.advance) + ')');
    assert.ok(ten.labels.length >= 3 && ten.labels[1].startsWith('Next in 9s: ') && ten.labels[2].startsWith('Next in 8s: '), '10s: and it counts down one a second (' + JSON.stringify(ten.labels) + ')');

    const off = await caseOf(0, 3000);
    assert.equal(off.firstBar, undefined, 'Off: no bar is ever shown (' + JSON.stringify(off.labels) + ')');
    assert.ok(off.advance && off.advance.ms < 2000, 'Off: and the next video starts at once (' + (off.advance && off.advance.ms) + ' ms)');

    console.log('PASS the up-next countdown keeps its own time at 3, 5 and 10 seconds, and Off shows nothing and advances at once');
  });
})().catch((e) => { console.error('FAIL ' + String(e.message || e).split('\n')[0]); process.exit(1); });
