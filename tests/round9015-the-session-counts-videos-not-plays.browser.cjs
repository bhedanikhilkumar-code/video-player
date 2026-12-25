// Round 9015: the sleep timer's session recap said "This session: {m} min, {n} videos" and counted n
// from stats.plays, which counts plays - so one video played three times in a sitting was summarised
// as "3 videos". The number follows the word: each video whose play count grew since the timer was
// set counts once. The plays are driven through the app's own counter (__vpCountPlay7539), the one
// the player uses, rather than by writing stats by hand.
//
// Both sentences are covered, because a count that concatenates a number to one word reads wrong at
// exactly the case this fix creates: the plural end to end (two videos, one of them replayed, so the
// replay cannot be double counted) and the singular template in all three languages, where the word
// for "video" and its agreement change.
//
// Timing note: a fixed wait is an assumption about timing dressed as a check. The recap appears when
// the one-minute timer the ?sleep=1 door arms runs out, so this waits for the line.
const assert = require('node:assert/strict');

require('./round445-harness.cjs')(async ({ p, pick, files, origin, errors }) => {
  await p.goto(origin + '/?sleep=1');
  await p.waitForFunction(() => window.__vpMainOk325 && window.__vpLocalQueue443, null, { timeout: 60000 });
  await p.waitForTimeout(400);
  const armed = await p.evaluate(() => !!window.__vpSleepSess279);
  assert.equal(armed, true, 'the sleep door armed a session');

  // A file plays for the whole session - the timer only ends a night that was watching something - and
  // one YouTube video is played twice through the app's own counter. Two videos, three plays: the recap
  // must say 2.
  await pick([files[0]]);
  await p.waitForTimeout(500);
  // The chip that carries the recap is offered only when the timer stopped something that was still
  // playing (8809), so the file loops: a short sample that ends before the minute is up would leave
  // the session with nothing playing and no recap to read.
  await p.evaluate(() => { const v = document.querySelector('#lpVideo'); v.loop = true; v.currentTime = 1; v.play(); });
  await p.waitForTimeout(2000);
  const counted = await p.evaluate(() => {
    const a = 'dQw4w9WgXcQ';
    const r = [];
    r.push(window.__vpCountPlay7539(a, true)); window.__vpPlayEnded7539();
    r.push(window.__vpCountPlay7539(a, true));
    return r;
  });
  assert.deepEqual(counted, [true, true], 'the play counter counted the two plays, got ' + JSON.stringify(counted));

  // The timer is one minute; wait for the recap line the app prints when it ends.
  await p.waitForFunction(() => !!document.getElementById('sleepMore') && !document.getElementById('sleepMore').hidden, null, { timeout: 90000 });
  await p.waitForTimeout(600);
  const label = await p.evaluate(() => (document.getElementById('sleepLabel') || {}).textContent || '');
  assert.ok(/This session/.test(label), 'the recap line is there (' + label + ')');
  assert.ok(/2 videos\b/.test(label), 'two videos played three times is two videos in the recap, got ' + JSON.stringify(label));
  assert.ok(!/3 videos/.test(label), 'the recap does not count the replay as a third video, got ' + JSON.stringify(label));

  // The singular sentence, in each language, from the app's own translator. The two sentences have to
  // be different strings: the count picks between them, so a language where they are the same string
  // would print the plural after a count of one.
  const shapes = {};
  const read = () => p.evaluate(() => ({
    one: window.T('This session: {m} min, 1 video'),
    many: window.T('This session: {m} min, {n} videos'),
  }));
  shapes.en = await read();
  for (const lang of ['hi', 'gu']) {
    await p.evaluate(() => document.getElementById('langBtn').click());
    await p.waitForFunction((prev) => window.T('This session: {m} min, 1 video') !== prev, shapes.en.one, { timeout: 20000 }).catch((e) => { throw new Error('round9015-the-session-counts-videos-not-plays: the session line never changed within its timeout - the state this guard reads below is that line, so a timeout here is the finding, not a slow box: ' + e.message); });
    shapes[lang] = await read();
  }
  for (const lang of ['en', 'hi', 'gu']) {
    assert.ok(shapes[lang] && shapes[lang].one && shapes[lang].many, 'both sentences exist in ' + lang + ', got ' + JSON.stringify(shapes[lang]));
    assert.notEqual(shapes[lang].one, shapes[lang].many, 'the singular and plural sentences differ in ' + lang + ', got ' + JSON.stringify(shapes[lang]));
  }
  assert.match(shapes.hi.one, /\u0935\u0940\u0921\u093f\u092f\u094b/, 'the Hindi singular names a video, got ' + JSON.stringify(shapes.hi.one));
  assert.match(shapes.gu.one, /\u0ab5\u0abf\u0aa1\u0abf\u0aaf\u0acb/, 'the Gujarati singular names a video, got ' + JSON.stringify(shapes.gu.one));
  assert.deepEqual(errors, [], 'no page errors');
  console.log('PASS 9015: a video replayed in one sitting counts once, and the singular and plural sentences are distinct in all three languages');
});
