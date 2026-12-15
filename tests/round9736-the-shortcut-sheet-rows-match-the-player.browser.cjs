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

  // sc11 "S with a link open: save this moment" and sc12 ", / . with a link open: previous / next saved moment".
  // The prompt is part of the row's promise: S opens a name box, and the moment is only saved once it is answered.
  const saveMoment = async (name) => {
    await press('s');
    await p.waitForFunction(() => !!document.getElementById('vpAskBg'), null, { timeout: 5000 });
    const asked = await p.evaluate(() => {
      const m = document.getElementById('vpAskMessage');
      return m ? m.textContent : '';
    });
    assert.match(asked, /Name this moment/, 'S asks for a name before it saves (sc11)');
    await p.evaluate((n) => {
      const inp = document.querySelector('#vpAskBg .vp-ask-in');
      inp.value = n;
      inp.dispatchEvent(new Event('input', { bubbles: true }));
      const btns = document.querySelectorAll('#vpAskBg .vp-ask-row .chip');
      btns[btns.length - 1].click();
    }, name);
    await p.waitForTimeout(900);
  };

  await at(120);
  await saveMoment('Hook');
  await at(300);
  await saveMoment('Second');
  const stored = await p.evaluate(() => JSON.parse(localStorage.getItem('vp-marks.v1') || '{}'));
  assert.deepEqual(stored.dQw4w9WgXcQ, [{ t: 120, name: 'Hook' }, { t: 300, name: 'Second' }],
    'the two moments are stored at the times they were saved (sc11)');
  const listed = await p.evaluate(() => (document.getElementById('markList') || {}).textContent || '');
  assert.match(listed, /Hook/, 'the saved moment is listed by its name (sc11)');

  await at(240);
  await fake.clear(p);
  await press(',');
  const backSeeks = (await sent()).filter((x) => x.startsWith('seekTo'));
  assert.equal(backSeeks.length, 1, ', sends one seek (sc12)');
  assert.equal(JSON.parse(backSeeks[0].split(':')[1])[0], 120, ', goes back to the previous saved moment (sc12)');
  await fake.clear(p);
  await press('.');
  const forwardSeeks = (await sent()).filter((x) => x.startsWith('seekTo'));
  assert.equal(forwardSeeks.length, 1, '. sends one seek (sc12)');
  assert.equal(JSON.parse(forwardSeeks[0].split(':')[1])[0], 300, '. goes forward to the next saved moment (sc12)');

  // sc9 "A / B: set loop points A and B, X: clear the A-B loop". The readout is the loop row's own label, which is
  // what a person sees change when the key is pressed.
  const loopLabel = () => p.evaluate(() => {
    const l = document.getElementById('abLabel');
    return l ? l.textContent.replace(/\s+/g, ' ').trim() : '';
  });
  await at(120);
  await press('a');
  assert.match(await loopLabel(), /A 2:00/, 'A sets the start at the time on screen (sc9)');
  await at(240);
  await fake.clear(p);
  await press('b');
  assert.match(await loopLabel(), /Repeating 2:00 to 4:00/, 'B sets the end and the row says what repeats (sc9)');
  const backToA = (await sent()).filter((x) => x.startsWith('seekTo'));
  assert.equal(backToA.length, 1, 'B sends one seek back to A (sc9)');
  assert.equal(JSON.parse(backToA[0].split(':')[1])[0], 120, 'B takes the player back to A (sc9)');
  await press('x');
  assert.equal(await loopLabel(), 'Off', 'X clears the A-B loop (sc9)');

  assert.deepEqual(errors, []);
}).catch((e) => { console.error(e); process.exitCode = 1; });
