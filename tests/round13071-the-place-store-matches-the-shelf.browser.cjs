// Round 13071 (w3-storage): the place store remembers as many files as the shelf does.
//
// The place store trimmed itself to 30 records and the recent files list holds 40, so ten files that were still on the shelf
// lost their Continue row without a word. Space was never the reason - forty places are about three kilobytes of a five
// megabyte budget - so the limit is the shelf's, and it is now written once: window.__vpRecentMax12836, read by both of the
// shelf's trims and by the place store's. A second literal that happens to equal the first today is the same defect with a
// longer fuse, so the guard moves the shelf's number and checks the place store follows it.
//
// What the guard pins: the shelf writes its cap once as a constant and both of its trims read it; the place save asks the
// trim with no number of its own; the trim reads the shelf's constant rather than carrying one; a store over the cap is
// trimmed to it, oldest first; a store inside the cap is untouched; and the trim follows the shelf's number when it changes.
//
// GUARD-BUDGET: 60 s - the guard boots the page and drives the trim, and at 12 s alone it does not fit a loaded box's 30 s.
const assert = require('node:assert/strict');

const src = require('./page-source.cjs')();

function shelfCap() {
  const m = /window\.__vpRecentMax12836 = (\d+)/.exec(src);
  return m ? Number(m[1]) : null;
}

function shelfReaders() {
  return (src.match(/while \(ks\.length > window\.__vpRecentMax12836\)/g) || []).length;
}

function placeLiteral() {
  const m = /while \(keys\.length > (\d+)\) delete m\[keys\.shift\(\)\];\s*localStorage\.setItem\(PK/.exec(src);
  return m ? Number(m[1]) : null;
}

require('./round538-harness.cjs')(async ({ p, boot }) => {
  await boot();
  const cap = shelfCap();
  const own = placeLiteral();
  assert.ok(cap, 'the shelf writes its recent-files cap as one constant the place store can read (shelf '
    + (cap || 'writes no constant') + ', place ' + (own || 'carries no number of its own') + ')');
  assert.equal(shelfReaders(), 2, 'both shelf trims read that constant (' + shelfReaders() + ' of 2)');
  assert.ok(/__vpTrimPlaces13071\(m\)/.test(src), 'the place save asks the trim without a number of its own');
  assert.ok(!/__vpTrimPlaces13071\(m, \d+\)/.test(src), 'and no second literal rides in the call');
  /* Round 13552 (lane 13): the window was 500 characters from the opening brace to the closing "\n  };" - and round 13085 wrote a
     ten-line comment inside that function, so the window stopped before the body it was reading and the assertion reported null
     rather than a false trim. The trim itself is unchanged and still reads the shelf's cap; the window now reaches the end of the
     function, which is what it was always trying to do. */
  const body = /__vpTrimPlaces13071 = function \(m\) \{([\s\S]{0,4000}?)\n  \};/.exec(src);
  assert.ok(body && /window\.__vpRecentMax12836/.test(body[1]),
    'the trim reads the shelf\'s cap rather than carrying one');

  const out = await p.evaluate((keep) => {
    const trim = window.__vpTrimPlaces13071;
    if (typeof trim !== 'function') return { missing: true };
    const many = {};
    for (let i = 0; i < keep + 5; i++) many['file:n' + i + '.webm|1|' + i] = { t: 10 + i, a: 1000 + i };
    const trimmed = trim(JSON.parse(JSON.stringify(many)));
    const few = {};
    for (let i = 0; i < keep - 1; i++) few['file:k' + i + '.webm|1|' + i] = { t: 5, a: 1 };
    const untouched = trim(JSON.parse(JSON.stringify(few)));
    const was = window.__vpRecentMax12836;
    window.__vpRecentMax12836 = 25;
    const smaller = trim(JSON.parse(JSON.stringify(many)));
    window.__vpRecentMax12836 = was;
    return {
      missing: false,
      kept: Object.keys(trimmed).length,
      firstKept: Object.keys(trimmed)[0],
      lastKept: Object.keys(trimmed)[Object.keys(trimmed).length - 1],
      untouched: Object.keys(untouched).length,
      follows: Object.keys(smaller).length,
    };
  }, cap);

  assert.ok(!out.missing, 'the trim is on the page');
  assert.equal(out.kept, cap, 'a store over the cap is trimmed to the shelf\'s number (' + out.kept + ')');
  assert.equal(out.firstKept, 'file:n5.webm|1|5', 'the oldest records are the ones dropped (' + out.firstKept + ')');
  assert.equal(out.lastKept, 'file:n' + (cap + 4) + '.webm|1|' + (cap + 4), 'and the newest is kept (' + out.lastKept + ')');
  assert.equal(out.untouched, cap - 1, 'a store inside the cap is left alone (' + out.untouched + ')');
  assert.equal(out.follows, 25, 'the trim follows the shelf\'s number when the shelf changes it (' + out.follows + ')');

  console.log('PASS the place store remembers as many files as the shelf does (shelf ' + cap + ', both shelf trims and the '
    + 'place trim read it, oldest dropped first, and the store follows the shelf to 25)');
}).catch((e) => { console.error(e); process.exitCode = 1; });
