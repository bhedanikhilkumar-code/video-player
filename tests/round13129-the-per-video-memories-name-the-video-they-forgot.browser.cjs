// Round 13129 (w3-storage): the five per-video memories say which video they forgot, and one constant holds their number.
//
// The A/B loop, speed, rotation, picture look and zoom memories each keep a setting per video id and trimmed themselves to 25
// in their own touch() order, dropping the oldest with no word at all - the same silent loss round 13121 fixed for the
// per-file speed, volume and EQ, one key space over. Their number is their own: they are keyed by video id, not by a file, so
// how many videos remember a look and how many files the shelf lists are different numbers, and tying them together would be a
// new defect dressed as a fix.
//
// What the guard pins: one constant is written once and read by all five trims; no trim keeps a number of its own; the trim
// returns the ids it dropped, oldest first; moving the constant moves what the store keeps; and all five saves carry the
// notice that names the id which actually went.
//
// GUARD-BUDGET: 60 s - the guard boots the page and drives the trim, and alone it does not fit a loaded box's 30 s.
const assert = require('node:assert/strict');

const src = require('./page-source.cjs')();

function declared() {
  const m = /window\.__vpMemVideosMax13129 = (\d+)/.exec(src);
  return m ? Number(m[1]) : null;
}

require('./round538-harness.cjs')(async ({ p, boot }) => {
  await boot();
  const max = declared();
  const calls = (src.match(/__vpTrimMemVideos13129\(order, mem\)/g) || []).length;
  const notices = (src.match(/__vpMemDrop13129 && window\.__vpMemDrop13129\.length/g) || []).length;
  const own = (src.match(/while \(order\.length > (\d+)\)/g) || []);
  assert.ok(max, 'the five memories share one constant, written once (' + max + ')');
  assert.equal(calls, 5, 'all five trims read it (' + calls + ' of 5)');
  assert.deepEqual(own, [], 'and none of them keeps a number of its own any more (' + JSON.stringify(own) + ')');
  assert.equal(notices, 5, 'all five saves say which video went (' + notices + ' of 5)');

  const out = await p.evaluate((start) => {
    const trim = window.__vpTrimMemVideos13129;
    if (typeof trim !== 'function') return { missing: true };
    const build = (n) => {
      const order = [], mem = {};
      for (let i = 0; i < n; i++) { const id = 'vid' + String(i).padStart(2, '0'); order.push(id); mem[id] = { v: i }; }
      return { order, mem };
    };
    const was = window.__vpMemVideosMax13129;
    window.__vpMemVideosMax13129 = 40;
    const over = build(45);
    const dropped = trim(over.order, over.mem);
    const under = build(39);
    const none = trim(under.order, under.mem);
    window.__vpMemVideosMax13129 = 25;
    const small = build(45);
    trim(small.order, small.mem);
    window.__vpMemVideosMax13129 = was;
    return {
      missing: false,
      kept: over.order.length,
      dropped: Array.isArray(dropped) ? dropped.length : -1,
      firstDropped: Array.isArray(dropped) ? dropped[0] : '',
      goneFromMem: Object.keys(over.mem).indexOf('vid00') < 0,
      lastKept: over.order[over.order.length - 1],
      untouched: under.order.length,
      noneDropped: Array.isArray(none) ? none.length : -1,
      follows: small.order.length,
    };
  }, max);

  assert.ok(!out.missing, 'the trim is on the page');
  assert.equal(out.kept, 40, 'the store keeps the constant it is given (' + out.kept + ')');
  assert.equal(out.dropped, 5, 'and the trim reports the ids it dropped (' + out.dropped + ')');
  assert.equal(out.firstDropped, 'vid00', 'the oldest id is the one dropped (' + out.firstDropped + ')');
  assert.ok(out.goneFromMem, 'and it is gone from the map, not only from the order');
  assert.equal(out.lastKept, 'vid44', 'the newest is kept (' + out.lastKept + ')');
  assert.equal(out.untouched, 39, 'a store inside the constant is left alone (' + out.untouched + ')');
  assert.equal(out.noneDropped, 0, 'and nothing is reported as dropped there (' + out.noneDropped + ')');
  assert.equal(out.follows, 25, 'moving the constant moves what the store keeps (' + out.follows + ')');

  console.log('PASS the per-video memories share one constant, keep what it says, and name the video they forgot (40 kept, '
    + 'the oldest id dropped and reported, and 25 when the constant moves)');
}).catch((e) => { console.error(e); process.exitCode = 1; });
