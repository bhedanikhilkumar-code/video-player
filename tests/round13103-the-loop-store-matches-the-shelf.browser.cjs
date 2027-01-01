// Round 13103 (w3-storage): the practice loop store keeps as many files as the shelf does, and names the one it forgets.
//
// "Remember this loop" keeps a drilled passage per device file, keyed name|size|modified, and round 7547's comment says
// "up to 25 files, oldest forgotten" - while the shelf holds 40. A person who drilled passages on thirty files kept loops
// for the last twenty-five saved and lost the rest with no word, on the one store in the app that holds work they made by
// hand. Twenty-five loop records are a few kilobytes, so the number was never about space; it is the shelf's now, read from
// the constant round 13071 wrote, and the save says which file's loop it dropped the way round 9442 made the shelf say it.
//
// What the guard pins: the save asks one named trim; the trim takes no number and reads the shelf's cap; a store over the
// cap is trimmed to it, oldest first, and reports the keys it dropped; a store inside the cap is untouched; the trim follows
// the shelf when the shelf's number changes; and the success message names the file the trim actually dropped - the oldest
// record - through the trim's own dropped list rather than a guess.
//
// GUARD-BUDGET: 60 s - the guard boots the page and drives the trim, and alone it does not fit a loaded box's 30 s.
const assert = require('node:assert/strict');

const src = require('./page-source.cjs')();

function shelfCap() {
  const m = /window\.__vpRecentMax12836 = (\d+)/.exec(src);
  return m ? Number(m[1]) : null;
}

function ownNumber() {
  const m = /while \(ks\.length > (\d+)\) delete o\[ks\.shift\(\)\];/.exec(src);
  return m ? Number(m[1]) : null;
}

require('./round538-harness.cjs')(async ({ p, boot }) => {
  await boot();
  const cap = shelfCap();
  const own = ownNumber();
  assert.ok(cap, 'the shelf still writes the cap this store should read (' + cap + ')');
  assert.ok(/__vpTrimLoops13103\(o\)/.test(src), 'the practice loop save asks one named trim without a number of its own (loops '
    + (own ? 'trim to ' + own + ' by themselves' : 'ask the trim') + ', shelf ' + cap + ')');
  assert.ok(!/__vpTrimLoops13103\(o, \d+\)/.test(src), 'and no second literal rides in the call');
  const body = /__vpTrimLoops13103 = function \(m\) \{([\s\S]{0,500}?)\n  \};/.exec(src);
  assert.ok(body && /window\.__vpRecentMax12836/.test(body[1]), 'the trim reads the shelf\'s cap rather than carrying one');
  assert.ok(/window\.__vpLoopDrop13103/.test(src), 'the save leaves the name of the file it dropped where the message can read it');
  assert.ok(/vpLoopDropName13103\(dropped13103\)/.test(src), 'and it takes that name from the trim\'s own dropped list, not from a guess');

  const out = await p.evaluate((keep) => {
    const trim = window.__vpTrimLoops13103;
    if (typeof trim !== 'function') return { missing: true };
    const many = {};
    for (let i = 0; i < keep + 5; i++) many['n' + i + '.webm|1|' + i] = { a: 1, b: 2, n: 0 };
    const over = JSON.parse(JSON.stringify(many));
    const dropped = trim(over);
    const few = {};
    for (let i = 0; i < keep - 1; i++) few['k' + i + '.webm|1|' + i] = { a: 1, b: 2 };
    const under = JSON.parse(JSON.stringify(few));
    const none = trim(under);
    const was = window.__vpRecentMax12836;
    window.__vpRecentMax12836 = 25;
    const smaller = JSON.parse(JSON.stringify(many));
    trim(smaller);
    window.__vpRecentMax12836 = was;
    const keys = Object.keys(over);
    return {
      missing: false,
      kept: keys.length,
      dropped: Array.isArray(dropped) ? dropped.length : -1,
      firstDropped: Array.isArray(dropped) ? dropped[0] : '',
      lastKept: keys[keys.length - 1],
      untouched: Object.keys(under).length,
      noneDropped: Array.isArray(none) ? none.length : -1,
      follows: Object.keys(smaller).length,
      named: typeof window.vpLoopDropName13103 === 'function' ? window.vpLoopDropName13103(dropped) : null,
    };
  }, cap);

  assert.ok(!out.missing, 'the trim is on the page');
  assert.equal(out.kept, cap, 'a store over the cap is trimmed to the shelf\'s number (' + out.kept + ')');
  assert.equal(out.dropped, 5, 'and the trim reports the records it dropped (' + out.dropped + ')');
  assert.equal(out.firstDropped, 'n0.webm|1|0', 'the oldest records are the ones dropped (' + out.firstDropped + ')');
  assert.equal(out.lastKept, 'n' + (cap + 4) + '.webm|1|' + (cap + 4), 'and the newest is kept (' + out.lastKept + ')');
  assert.equal(out.untouched, cap - 1, 'a store inside the cap is left alone (' + out.untouched + ')');
  assert.equal(out.noneDropped, 0, 'and nothing is reported as dropped there (' + out.noneDropped + ')');
  assert.equal(out.follows, 25, 'the trim follows the shelf\'s number when the shelf changes it (' + out.follows + ')');
  // The sentence the person reads names the file that was actually dropped, which is the oldest record in the store - not
  // some name that happens to be in the list.
  assert.equal(out.named, 'n0.webm', 'the message names the file whose loop was dropped, and it is the oldest (' + out.named + ')');

  console.log('PASS the practice loop store keeps as many files as the shelf does (shelf ' + cap + ', the trim reads it, '
    + 'oldest dropped first and named, and it follows the shelf to 25)');
}).catch((e) => { console.error(e); process.exitCode = 1; });
