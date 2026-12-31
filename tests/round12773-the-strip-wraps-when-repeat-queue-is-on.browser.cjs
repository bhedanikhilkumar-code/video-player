// Round 12773 (queue lane): with Repeat queue on, the strip said nothing followed while the bar said the first row did.
// The up-next strip ("Plays after this:") slices the queue from the row after the playing one and hides itself when that
// slice is empty. The up-next countdown bar names the row the queue will actually play, through upnextPeek(), which wraps
// to the first row when Repeat queue is on - the same rule playNext applies. So at the last row with Repeat on, the two
// surfaces on one screen disagreed in the same second: measured on the tip with a queue of four, the strip was hidden
// while the bar read "Next in 4s: Video A", and after the countdown Video A was playing. With Repeat off both are silent
// and both are right, and with one row queued and Repeat on the bar names that same video, which is what comes back.
// The change is the strip's own: when the slice would be empty and Repeat queue is on, take the first three rows from the
// top. Shuffle is untouched (the strip already reads the bag, and the bar says "a shuffled pick" because the bag is
// random), and Repeat off is untouched (hiding is the truth there).
// What this cannot measure: which video a real player starts; it reads the page's own now-playing line and the bar.
// Run: NODE_PATH=/tmp/vp-test-tools/node_modules node tests/round12773-the-strip-wraps-when-repeat-queue-is-on.browser.cjs
const assert = require('node:assert/strict');
const path = require('node:path');
const harness = require('./round538-harness.cjs');
const fake = require('./fake-player-iframe.cjs');
process.chdir(path.join(__dirname, '..'));

const A = 'dQw4w9WgXcQ', B = 'aqz-KE-bpKQ', C = 'jNQXAC9IVRw', D = '9bZkp7q19f0';

(async () => {
  await harness(async ({ p }) => {
    const seed = (ids, repeat) => p.evaluate(({ ids, repeat }) => {
      const pr = JSON.parse(localStorage.getItem('vp-prefs.v1') || '{}');
      pr.upnextSecs = 5; pr.autoCont = true;
      localStorage.setItem('vp-prefs.v1', JSON.stringify(pr));
      localStorage.setItem('vp-queue-modes.v1', JSON.stringify({ shuffle: false, repeat: !!repeat, auto: true }));
      localStorage.setItem('vp-library.v1', JSON.stringify({ queue: ids.map((x) => ({ id: x.id, title: x.title })), favs: [], hist: [], later: [] }));
    }, { ids, repeat });
    const read = () => p.evaluate(() => {
      const host = document.getElementById('upnext3');
      return {
        strip: [...document.querySelectorAll('#upnext3 .uq3-item .uq3-t')].map((x) => x.textContent),
        stripHidden: !!(host && host.hidden),
        barHidden: !!(document.getElementById('upnextBar') || {}).hidden,
        bar: (document.getElementById('upnextT') || {}).textContent || '',
        now: (document.getElementById('infoTitle') || {}).textContent || '',
        qmsg: (document.getElementById('queueModeMsg') || {}).textContent || '',
      };
    });
    const playLastAndFinish = async (ids) => {
      await p.reload({ waitUntil: 'domcontentloaded' });
      await p.waitForTimeout(1400);
      await fake.install(p);
      const last = ids[ids.length - 1].id;
      await p.evaluate((v) => { document.querySelector('#queueList .lib-item[data-vid="' + v + '"] .lib-open').click(); }, last);
      await p.waitForFunction((v) => String((document.querySelector('#url, #linkInput, input[type="url"]') || {}).value || '').indexOf(v) >= 0, last, { timeout: 20000 });
      await p.waitForTimeout(400);
      const f = fake.playerFrame(p);
      await f.evaluate(() => { try { window.__fakeFinish(); } catch (e) {} });
      await p.waitForTimeout(1200);
      return read();
    };

    const four = [{ id: A, title: 'Video A' }, { id: B, title: 'Video B' }, { id: C, title: 'Video C' }, { id: D, title: 'Video D' }];

    // Repeat on, the last row just ended: the bar names the row the queue wraps to, so the strip must name it too.
    await seed(four, true);
    const rep = await playLastAndFinish(four);
    assert.equal(rep.barHidden, false, 'with Repeat on the bar counts down to the row the queue wraps to (' + JSON.stringify(rep) + ')');
    assert.match(rep.bar, /Video A/, 'and the bar names Video A (' + rep.bar + ')');
    assert.equal(rep.stripHidden, false, 'so the strip is not empty: the strip names nothing while the bar says "' + rep.bar + '"');
    assert.equal(rep.strip[0], 'Video A', 'and the strip names the same row the bar does, first (' + rep.strip.join(', ') + ')');

    // And the row the bar promised is the one that plays.
    await p.waitForTimeout(5200);
    const played = await read();
    assert.equal(played.now, 'Video A', 'after the countdown the row the bar promised is playing (' + played.now + ')');
    assert.equal(played.strip[0], 'Video B', 'and the strip moves on with it (' + played.strip.join(', ') + ')');

    // Repeat off: the queue really is finished, and both surfaces say so by staying quiet.
    await seed(four, false);
    const off = await playLastAndFinish(four);
    assert.equal(off.barHidden, true, 'with Repeat off nothing follows, so the bar is hidden (' + JSON.stringify(off) + ')');
    assert.equal(off.stripHidden, true, 'and the strip is hidden too (' + off.strip.join(', ') + ')');
    assert.match(off.qmsg, /Queue finished/, 'and the page says the queue finished (' + off.qmsg + ')');

    // One row, Repeat on: the wrap is that same video, and the strip must say so the way the bar does.
    const one = [{ id: A, title: 'Video A' }];
    await seed(one, true);
    const single = await playLastAndFinish(one);
    assert.match(single.bar, /Video A/, 'with one row and Repeat on the bar names that video (' + single.bar + ')');
    assert.equal(single.stripHidden, false, 'and the strip is not empty while the bar counts down to it');
    assert.equal(single.strip[0], 'Video A', 'and the strip names it (' + single.strip.join(', ') + ')');
  });
  console.log('PASS round 12773: with Repeat queue on the strip names the row the countdown bar names, at the last row and with a single row; with Repeat off both stay silent and the page says the queue finished.');
})().catch((e) => { console.error('FAIL round 12773:', e && e.message); process.exit(1); });
