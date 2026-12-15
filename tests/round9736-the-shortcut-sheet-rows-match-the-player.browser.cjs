// Round 9736 (w2): the shortcut sheet makes numeric promises - "back / forward 10 seconds", "back / forward 30 seconds",
// "back / forward 1 minute", "jump to 0% - 90% of the video", "by your seek step (5, 10, 15 or 30 seconds)". Nobody had
// measured them against a player, so a row could say 30 while the key moved 20 and nothing would notice.
//
// The fake player is what makes this measurable: the app sends seekTo, and the test reads what it sent. Each assertion
// names the row it belongs to, so a change to the key's amount fails here and the sheet gets corrected in the same round.
const assert = require('node:assert/strict');
const fake = require('./fake-player-iframe.cjs');

require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await fake.install(p);
  await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 60000 });
  await p.evaluate(() => {
    const prefs = JSON.parse(localStorage.getItem('vp-prefs.v1') || '{}');
    prefs.seekStep = 30; prefs.loop = false;
    localStorage.setItem('vp-prefs.v1', JSON.stringify(prefs));
    const i = document.getElementById('linkInput');
    i.value = 'https://www.youtube.com/watch?v=dQw4w9WgXcQ';
    i.dispatchEvent(new Event('input', { bubbles: true }));
    document.getElementById('loadBtn').click();
  });
  await p.waitForTimeout(2500);

  const frame = fake.playerFrame(p);
  const at = async (t) => {
    await frame.evaluate((tt) => window.parent.postMessage(JSON.stringify({ event: 'infoDelivery', info: { currentTime: tt, duration: 600, playerState: 1 } }), '*'), t);
    await p.waitForTimeout(600);
  };
  const press = async (key) => {
    await p.evaluate((k) => document.body.dispatchEvent(new KeyboardEvent('keydown', { key: k, bubbles: true, cancelable: true })), key);
    await p.waitForTimeout(450);
  };
  const sent = async () => (await fake.commands(p)).map((c) => c.func + ':' + JSON.stringify(c.args));

  // Each row: the key, the seconds the sheet promises, and the row it comes from.
  const seekRows = [
    ['[', -30, 'sc53 "back 30 seconds"'],
    [']', 30, 'sc53 "forward 30 seconds"'],
    ['j', -10, 'sc3 "back 10 seconds"'],
    ['l', 10, 'sc3 "forward 10 seconds"'],
    ['PageUp', -60, 'sc54 "back 1 minute"'],
    ['PageDown', 60, 'sc54 "forward 1 minute"'],
    ['ArrowLeft', -30, 'sc2 "back by your seek step" (30 here)'],
    ['ArrowRight', 30, 'sc2 "forward by your seek step" (30 here)']
  ];
  for (const [key, delta, row] of seekRows) {
    await at(300);
    await fake.clear(p);
    await press(key);
    const seeks = (await sent()).filter((s) => s.startsWith('seekTo'));
    assert.equal(seeks.length, 1, `${key} sends one seek (${row})`);
    const target = JSON.parse(seeks[0].split(':')[1])[0];
    assert.equal(target, 300 + delta, `${key} moves ${delta}s from 300 (${row})`);
  }

  // sc6: "0 - 9: jump to 0% - 90% of the video", measured on a 600 s video.
  for (const [key, target] of [['0', 0], ['5', 300], ['9', 540]]) {
    await at(100);
    await fake.clear(p);
    await press(key);
    const seeks = (await sent()).filter((s) => s.startsWith('seekTo'));
    assert.equal(seeks.length, 1, `${key} sends one seek (sc6)`);
    assert.equal(JSON.parse(seeks[0].split(':')[1])[0], target, `${key} jumps to ${target}s of 600 (sc6)`);
  }

  // sc5 "M: mute". Only the first press is asserted: the app decides between mute and unMute from the mute state the
  // player reports back, and the fake player does not report one - so how a second press behaves is a question about a
  // real player, which is out of scope here (the sheet's claim is that M mutes, and that is what is measured).
  await at(100);
  await fake.clear(p);
  await press('m');
  assert.deepEqual((await sent()).filter((s) => /^mute|^unMute/.test(s)), ['mute:[]'], 'M mutes (sc5)');

  // sc7 "C: subtitles on / off" - the "on" half, for the same reason.
  await fake.clear(p);
  await press('c');
  assert.ok((await sent()).some((s) => s.startsWith('loadModule:["captions"]')), 'C turns the caption module on (sc7)');

  // sc10 "T with a link open: cinema mode on / off"
  const cinema = () => p.evaluate(() => !!document.querySelector('.cinema-on'));
  assert.equal(await cinema(), false, 'cinema mode starts off (sc10)');
  await press('t');
  assert.equal(await cinema(), true, 'T turns cinema mode on (sc10)');
  await press('t');
  assert.equal(await cinema(), false, 'a second T turns it off (sc10)');

  assert.deepEqual(errors, []);
}).catch((e) => { console.error(e); process.exitCode = 1; });
