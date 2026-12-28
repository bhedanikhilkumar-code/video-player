// Round 13080 (w3-storage): the heat strip remembers as many files as the shelf does.
//
// vp-hot288.v1 keeps the most-watched moments for the files a person plays, and it trimmed itself to 25 records with a
// number of its own. The shelf holds 40 files, so a person with forty files half-watched keeps a history row and a saved
// place for all forty and heat for the last twenty-five opened: the strip for a file still on the shelf comes back empty
// and nothing said why. Space is not the reason - twenty-five heat records of sixty buckets are about five kilobytes of a
// five megabyte budget - so the number is the shelf's, read from the one constant round 13071 wrote for it.
//
// What the guard pins: the save asks one named trim; the trim takes no number of its own and reads the shelf's cap; a store
// over the cap is trimmed to it, oldest first; a store inside the cap is untouched; and the trim follows the shelf's number
// when the shelf changes it.
//
// GUARD-BUDGET: 60 s - the guard boots the page and drives the trim, and alone it does not fit a loaded box's 30 s.
const assert = require('node:assert/strict');

const src = require('./page-source.cjs')();

function shelfCap() {
  const m = /window\.__vpRecentMax12836 = (\d+)/.exec(src);
  return m ? Number(m[1]) : null;
}

function ownNumber() {
  const m = /while \(ks\.length > (\d+)\) \{ delete m\[ks\[0\]\]; ks = Object\.keys\(m\); \}/.exec(src);
  return m ? Number(m[1]) : null;
}

require('./round538-harness.cjs')(async ({ p, boot }) => {
  await boot();
  const cap = shelfCap();
  const own = ownNumber();
  assert.ok(cap, 'the shelf still writes the cap this store should read (' + cap + ')');
  assert.ok(/__vpTrimHeat13080\(m\)/.test(src), 'the heat save asks one named trim without a number of its own (heat '
    + (own ? 'trims to ' + own + ' by itself' : 'asks the trim') + ', shelf ' + cap + ')');
  assert.ok(!/__vpTrimHeat13080\(m, \d+\)/.test(src), 'and no second literal rides in the call');
  const body = /__vpTrimHeat13080 = function \(m\) \{([\s\S]{0,500}?)\n  \};/.exec(src);
  assert.ok(body && /window\.__vpRecentMax12836/.test(body[1]), 'the trim reads the shelf\'s cap rather than carrying one');

  const out = await p.evaluate((keep) => {
    const trim = window.__vpTrimHeat13080;
    if (typeof trim !== 'function') return { missing: true };
    const many = {};
    for (let i = 0; i < keep + 5; i++) many['f' + i + '.webm|1'] = { b: [i, i + 1] };
    const over = JSON.parse(JSON.stringify(many));
    const dropped = trim(over);
    const few = {};
    for (let i = 0; i < keep - 1; i++) few['k' + i + '.webm|1'] = { b: [i] };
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
    };
  }, cap);

  assert.ok(!out.missing, 'the trim is on the page');
  assert.equal(out.kept, cap, 'a store over the cap is trimmed to the shelf\'s number (' + out.kept + ')');
  assert.equal(out.dropped, 5, 'and the trim reports the records it dropped (' + out.dropped + ')');
  assert.equal(out.firstDropped, 'f0.webm|1', 'the oldest records are the ones dropped (' + out.firstDropped + ')');
  assert.equal(out.lastKept, 'f' + (cap + 4) + '.webm|1', 'and the newest is kept (' + out.lastKept + ')');
  assert.equal(out.untouched, cap - 1, 'a store inside the cap is left alone (' + out.untouched + ')');
  assert.equal(out.noneDropped, 0, 'and nothing is reported as dropped there (' + out.noneDropped + ')');
  assert.equal(out.follows, 25, 'the trim follows the shelf\'s number when the shelf changes it (' + out.follows + ')');

  console.log('PASS the heat strip remembers as many files as the shelf does (shelf ' + cap + ', the trim reads it, oldest '
    + 'dropped first and reported, and it follows the shelf to 25)');
}).catch((e) => { console.error(e); process.exitCode = 1; });
