// Round 9736 (w2): the shortcut sheet makes numeric promises - "back / forward 10 seconds", "back / forward 30 seconds",
// "back / forward 1 minute", "jump to 0% - 90% of the video", "by your seek step (5, 10, 15 or 30 seconds)". Nobody had
// measured them against a player, so a row could say 30 while the key moved 20 and nothing would notice.
//
// Round 13094 (w2) repaired two things about how it measured, and neither of them is the app's arithmetic:
//
// 1. The rows were typed into this file. The sheet is what makes the promise, so the promise is read off the sheet now:
//    each row is found by its id, the seconds it promises come out of its own words, and the keys it names are the keys
//    pressed. A reworded row that keeps its promise passes; a row that promises 30 while the key moves 20 fails, and the
//    message quotes the row as it reads at run time. Nothing here asserts a sentence.
// 2. It set the player's clock with a single infoDelivery posted by hand, and one delivery does not pin the app's clock:
//    between deliveries the app moves its own time forward, so every seek carried the time the app happened to have and
//    the guard measured its own setup. The fake's hold (round 13051) keeps reporting one time until the test lets go.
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
  const DUR = 600;
  // Puts the player at a time and keeps it there: the fake reports the same time every 120 ms until release, so a
  // gesture's arithmetic is measured against a number that held still. The app's own time moves by up to half a second
  // between beats, which is why the assertions below allow one second of slack and no more.
  const at = async (t) => {
    await frame.evaluate((tt) => { window.__fakeState.duration = 600; window.__fakeHold(tt); }, t);
    await p.waitForTimeout(450);
  };
  const release = async () => { await frame.evaluate(() => window.__fakeRelease()); };
  const press = async (key) => {
    await p.evaluate((k) => document.body.dispatchEvent(new KeyboardEvent('keydown', { key: k, bubbles: true, cancelable: true })), key);
    await p.waitForTimeout(450);
  };
  const sent = async () => (await fake.commands(p)).map((c) => c.func + ':' + JSON.stringify(c.args));
  const near = (actual, expected, what) => assert.ok(Math.abs(actual - expected) <= 1, `${what} (got ${actual}, wanted ${expected})`);
  // Round 13094: fake.clear() empties window.__cmds, but commands() reads the copy the fake keeps in localStorage when
  // there is one, so a cleared log still reports everything the run ever sent. Each measurement takes the slice the
  // gesture added, which is what the assertion is about - and does not need the shared fixture changed under every
  // other guard that counts commands.
  const since = async (before) => (await sent()).slice(before);

  // The rows, read from the page as a person reads them.
  const rows = await p.evaluate(() => {
    const out = {};
    ['#sc2', '#sc3', '#sc53', '#sc54', '#sc6'].forEach((id) => {
      const el = document.querySelector(id);
      out[id] = el ? (el.textContent || '').replace(/\s+/g, ' ').trim() : null;
    });
    return out;
  });
  for (const id of Object.keys(rows)) assert.ok(rows[id], `the sheet has its row ${id} (${JSON.stringify(rows)})`);

  const seekStep = await p.evaluate(() => JSON.parse(localStorage.getItem('vp-prefs.v1') || '{}').seekStep);
  const secondsIn = (text) => {
    const m = /(\d+)\s*minute/.exec(text); if (m) return Number(m[1]) * 60;
    const s = /(\d+)\s*seconds?/.exec(text); if (s) return Number(s[1]);
    return null;
  };
  // sc2 promises the seek step rather than a number of its own: the row lists the steps and the app is set to one.
  const promiseOf = (id) => (id === '#sc2' ? seekStep : secondsIn(rows[id]));

  // Each row names the keys it is about, so a row that stops naming its own control fails here instead of being tested
  // by a key nobody could find in the sheet.
  const seekRows = [
    ['[', -1, '#sc53', '['], [']', 1, '#sc53', ']'],
    ['j', -1, '#sc3', 'J'], ['l', 1, '#sc3', 'L'],
    ['PageUp', -1, '#sc54', 'Page Up'], ['PageDown', 1, '#sc54', 'Page Down'],
    ['ArrowLeft', -1, '#sc2', 'Left'], ['ArrowRight', 1, '#sc2', 'Right']
  ];
  for (const [key, sign, id, names] of seekRows) {
    const promised = promiseOf(id);
    assert.equal(typeof promised, 'number', `${id} states how far it moves (${rows[id]})`);
    assert.ok(rows[id].includes(names), `${id} names the ${names} key it is about (${rows[id]})`);
    if (id === '#sc2') assert.ok(new RegExp('(^|\\D)' + seekStep + '(\\D|$)').test(rows[id]), `#sc2 lists the step the app is set to (${seekStep}) in its own words (${rows[id]})`);
    await at(300);
    const before = (await sent()).length;
    await press(key);
    const seeks = (await since(before)).filter((s) => s.startsWith('seekTo'));
    assert.equal(seeks.length, 1, `${key} sends one seek (${rows[id]})`);
    const target = JSON.parse(seeks[0].split(':')[1])[0];
    near(target - 300, sign * promised, `${key} moves ${sign * promised}s from 300, as ${id} promises, and the row reads "${rows[id]}"`);
    await release();
  }

  // sc6: "0 - 9: jump to 0% - 90% of the video". The range is the row's own; the jump is measured on a 600 s video.
  const pct = (() => { const m = /(\d+)%\s*-\s*(\d+)%/.exec(rows['#sc6']); return m ? { lo: Number(m[1]), hi: Number(m[2]) } : null; })();
  assert.ok(pct, `#sc6 states the range it jumps over (${rows['#sc6']})`);
  for (const key of ['0', '5', '9']) {
    const share = pct.lo + (Number(key) / 9) * (pct.hi - pct.lo);
    const target = Math.round((DUR * share) / 100);
    await at(100);
    const before = (await sent()).length;
    await press(key);
    const seeks = (await since(before)).filter((s) => s.startsWith('seekTo'));
    assert.equal(seeks.length, 1, `${key} sends one seek (${rows['#sc6']})`);
    near(JSON.parse(seeks[0].split(':')[1])[0], target, `${key} jumps to ${share}% of ${DUR}s, as #sc6 promises, and the row reads "${rows['#sc6']}"`);
    await release();
  }
  await release();

  // sc5 "M: mute". Only the first press is asserted: the app decides between mute and unMute from the mute state the
  // player reports back, and the fake player does not report one - so how a second press behaves is a question about a
  // real player, which is out of scope here (the sheet's claim is that M mutes, and that is what is measured).
  await at(100);
  let mark = (await sent()).length;
  await press('m');
  assert.deepEqual((await since(mark)).filter((s) => /^mute|^unMute/.test(s)), ['mute:[]'], 'M mutes (sc5)');

  // sc7 "C: subtitles on / off" - the "on" half, for the same reason.
  mark = (await sent()).length;
  await press('c');
  assert.ok((await since(mark)).some((s) => s.startsWith('loadModule:["captions"]')), 'C turns the caption module on (sc7)');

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
  const marks = stored.dQw4w9WgXcQ || [];
  assert.deepEqual(marks.map((m) => m.name), ['Hook', 'Second'], 'the two moments are stored under their names (sc11)');
  near(marks[0] ? marks[0].t : NaN, 120, 'the first moment is stored at the time it was saved');
  near(marks[1] ? marks[1].t : NaN, 300, 'the second moment is stored at the time it was saved');
  const listed = await p.evaluate(() => (document.getElementById('markList') || {}).textContent || '');
  assert.match(listed, /Hook/, 'the saved moment is listed by its name (sc11)');

  await at(240);
  mark = (await sent()).length;
  await press(',');
  const backSeeks = (await since(mark)).filter((x) => x.startsWith('seekTo'));
  assert.equal(backSeeks.length, 1, ', sends one seek (sc12)');
  near(JSON.parse(backSeeks[0].split(':')[1])[0], 120, ', goes back to the previous saved moment (sc12)');
  mark = (await sent()).length;
  await press('.');
  const forwardSeeks = (await since(mark)).filter((x) => x.startsWith('seekTo'));
  assert.equal(forwardSeeks.length, 1, '. sends one seek (sc12)');
  near(JSON.parse(forwardSeeks[0].split(':')[1])[0], 300, '. goes forward to the next saved moment (sc12)');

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
  mark = (await sent()).length;
  await press('b');
  assert.match(await loopLabel(), /Repeating 2:00 to 4:00/, 'B sets the end and the row says what repeats (sc9)');
  const backToA = (await since(mark)).filter((x) => x.startsWith('seekTo'));
  // An armed A-B loop re-seeks as the player's time is reported, so this asserts the property rather than a count:
  // pressing B takes the player back to A, and nothing it sends in that moment lands anywhere else.
  assert.ok(backToA.length >= 1, 'B sends the player back to A (sc9)');
  for (const s of backToA) near(JSON.parse(s.split(':')[1])[0], 120, 'B takes the player back to A (sc9)');
  await press('x');
  assert.equal(await loopLabel(), 'Off', 'X clears the A-B loop (sc9)');
  await release();

  assert.deepEqual(errors, []);
  console.log('PASS the shortcut sheet keeps its promises: every seek row moves the amount its own words promise, the rows name the keys they are about, and the saved moments and loop points land on the time on screen');
}).catch((e) => { console.error(e); process.exitCode = 1; });
