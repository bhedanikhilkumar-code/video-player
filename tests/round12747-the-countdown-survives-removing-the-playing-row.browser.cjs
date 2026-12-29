// Round 12747 (queue lane): removing the playing row from the queue took the up-next countdown with it.
// The countdown is the app's only chance to cancel an auto-next: the setting is "Up-next countdown: 5s" by default, and
// when a video ends the bar names the next one and counts down before it plays. upnextBegin() had an early branch for
// "the playing row is no longer in the queue" (qPos < 0) that called playNext() straight away and returned - so after a
// Remove of the playing row, the next video started the instant the video ended, with no bar and nothing to cancel.
// Measured on the tip, queue of three, B (the middle row) playing, B's row removed, then B finished: 700 ms later Video C
// was playing, the bar was never shown, and the strip had been promising "Plays after this: Video C" the whole time.
// The middle row matters: it is the state where the removal pointer (1) and "the row after the playing one" (0) are
// different rows, so a peek that ignored the pointer would name Video A - a video that has already played.
// The repair gives that path the same bar: upnextPeek() honours the removal pointer (qAfter) the way
// __vpQNextStart292() already does, and upnextBegin() no longer returns early when the pointer has a row to play.
// What this cannot measure: a real player's own end; the fake reports the end the way the app reads it.
// Run: NODE_PATH=/tmp/vp-test-tools/node_modules node tests/round12747-the-countdown-survives-removing-the-playing-row.browser.cjs
const assert = require('node:assert/strict');
const path = require('node:path');
const harness = require('./round538-harness.cjs');
const fake = require('./fake-player-iframe.cjs');
process.chdir(path.join(__dirname, '..'));

(async () => {
  await harness(async ({ p }) => {
    await p.evaluate(() => {
      const pr = JSON.parse(localStorage.getItem('vp-prefs.v1') || '{}');
      pr.upnextSecs = 5; pr.autoCont = true;
      localStorage.setItem('vp-prefs.v1', JSON.stringify(pr));
      localStorage.setItem('vp-queue-modes.v1', JSON.stringify({ shuffle: false, repeat: false, auto: true }));
      localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [
        { id: 'dQw4w9WgXcQ', title: 'Video A' }, { id: 'aqz-KE-bpKQ', title: 'Video B' },
        { id: 'jNQXAC9IVRw', title: 'Video C' }], favs: [], hist: [], later: [] }));
    });
    await p.reload({ waitUntil: 'domcontentloaded' });
    await p.waitForTimeout(1500);
    await fake.install(p);
    const read = () => p.evaluate(() => ({
      now: (document.getElementById('infoTitle') || {}).textContent || '',
      barHidden: !!(document.getElementById('upnextBar') || {}).hidden,
      bar: (document.getElementById('upnextT') || {}).textContent || '',
      strip: [...document.querySelectorAll('#upnext3 .uq3-item .uq3-t')].map((x) => x.textContent),
    }));

    await p.evaluate(() => { document.querySelector('#queueList .lib-item[data-vid="aqz-KE-bpKQ"] .lib-open').click(); });
    await p.waitForFunction(() => String((document.querySelector('#url, #linkInput, input[type="url"]') || {}).value || '').indexOf('aqz-KE') >= 0, null, { timeout: 20000 });
    await p.waitForTimeout(500);
    const playing = await read();
    assert.equal(playing.now, 'Video B', 'Video B, the middle row, is playing (' + JSON.stringify(playing) + ')');
    assert.deepEqual(playing.strip, ['Video C'], 'and the strip names the row after it (' + playing.strip.join(', ') + ')');

    // The playing row goes, the way a person clears a video they do not want to hear again.
    await p.evaluate(() => { document.querySelector('#queueList .lib-item[data-vid="aqz-KE-bpKQ"] .lib-act').click(); });
    await p.waitForTimeout(600);
    const removed = await read();
    assert.equal(removed.now, 'Video B', 'the video keeps playing after its row is removed (' + removed.now + ')');
    assert.deepEqual(removed.strip, ['Video C'], 'and the strip still names what plays after it (' + removed.strip.join(', ') + ')');

    // The video ends. The countdown the person set is what has to happen next.
    const f = fake.playerFrame(p);
    await f.evaluate(() => { try { window.__fakeFinish(); } catch (e) {} });
    await p.waitForTimeout(700);
    const atTheEnd = await read();
    assert.equal(atTheEnd.barHidden, false, 'the up-next bar appears at the end even though the playing row was removed (' + JSON.stringify(atTheEnd) + ')');
    assert.match(atTheEnd.bar, /Video C/, 'and it names the row the strip promised, not the row that already played (' + atTheEnd.bar + ')');
    assert.equal(atTheEnd.now, 'Video B', 'and nothing has started while it counts down (' + atTheEnd.now + ')');

    await p.waitForTimeout(5200);
    const after = await read();
    assert.equal(after.now, 'Video C', 'after the countdown the row the bar named is playing (' + after.now + ')');
    assert.equal(after.barHidden, true, 'and the bar is gone (' + JSON.stringify(after) + ')');
  });
  console.log('PASS round 12747: with the playing row removed from the queue, the end of the video still shows the up-next countdown, names the row the strip promised, starts nothing while it counts, and then plays that row.');
})().catch((e) => { console.error('FAIL round 12747:', e && e.message); process.exit(1); });
