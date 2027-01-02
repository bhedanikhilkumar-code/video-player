// Round 13121 (w3-storage): the per-file speed, volume and EQ memories keep as many files as the shelf does.
//
// vp-lpspeeds.v1, vp-lpvols.v1 and vp-lpeqs.v1 each trimmed themselves to 30 files - the number round 9345 gave them when it
// made them name the file they forgot - while the shelf holds 40. A person with forty files on the shelf kept the speed, the
// volume and the EQ for the last thirty they set and lost the rest silently on the next set. Space is not the reason: thirty
// small rows are a few kilobytes. The number is the shelf's now, read from window.__vpRecentMax12836, the constant rounds
// 13071, 13080, 13103 and 13109 already read.
//
// What the guard pins: all three saves ask one named trim, none carries a number of its own, the trim reads the shelf's cap,
// a store over the cap is trimmed to it oldest-first and reports the keys it dropped, a store inside the cap is untouched,
// and the trim follows the shelf when the shelf's number changes.
//
// GUARD-BUDGET: 90 s - the guard boots the page and drives the trim, and alone it does not fit a loaded box's 30 s.
const assert = require('node:assert/strict');

const src = require('./page-source.cjs')();

function shelfCap() {
  const m = /window\.__vpRecentMax12836 = (\d+)/.exec(src);
  return m ? Number(m[1]) : null;
}

function ownNumbers() {
  return (src.match(/while \(ks\.length > (\d+)\) \{ var k9345 = ks\.shift\(\)/g) || []);
}

require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await boot();
  const cap = shelfCap();
  const calls = (src.match(/__vpTrimMem13121\(/g) || []).length;
  const own = ownNumbers();
  assert.ok(cap, 'the shelf still writes the cap these stores should read (' + cap + ')');
  assert.equal(calls, 3, 'all three memories ask the named trim (' + calls + ' of 3)');
  assert.deepEqual(own, [], 'and none of them keeps a number of its own any more (' + JSON.stringify(own) + ')');
  assert.ok(!/__vpTrimMem13121\([a-z0-9]+, \d+\)/.test(src), 'no literal rides in the call');
  const body = /__vpTrimMem13121 = function \(m\) \{([\s\S]{0,500}?)\n  \};/.exec(src);
  assert.ok(body && /window\.__vpRecentMax12836/.test(body[1]), 'the trim reads the shelf\'s cap rather than carrying one');

  const out = await p.evaluate((keep) => {
    const trim = window.__vpTrimMem13121;
    if (typeof trim !== 'function') return { missing: true };
    const many = {};
    for (let i = 0; i < keep + 5; i++) many['m' + i + '.webm|1|' + i] = { s: 1 };
    const over = JSON.parse(JSON.stringify(many));
    const dropped = trim(over);
    const few = {};
    for (let i = 0; i < keep - 1; i++) few['k' + i + '.webm|1|' + i] = { s: 1 };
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
  assert.equal(out.firstDropped, 'm0.webm|1|0', 'the oldest records are the ones dropped (' + out.firstDropped + ')');
  assert.equal(out.lastKept, 'm' + (cap + 4) + '.webm|1|' + (cap + 4), 'and the newest is kept (' + out.lastKept + ')');
  assert.equal(out.untouched, cap - 1, 'a store inside the cap is left alone (' + out.untouched + ')');
  assert.equal(out.noneDropped, 0, 'and nothing is reported as dropped there (' + out.noneDropped + ')');
  assert.equal(out.follows, 25, 'the trim follows the shelf\'s number when the shelf changes it (' + out.follows + ')');

  // The sentence carries the number in its text, and a number in text is exactly what goes stale silently. So the guard
  // moves the shelf's constant to 25, seeds 25 files, opens a 26th and sets its speed: the notice must say 25 and name the
  // oldest file. That is what makes {cap} a reading rather than a second literal.
  const fixture = require('./round799-sqrt-fixture.cjs')();
  const openFile = async (name) => {
    await p.locator('#lpFile').setInputFiles(Object.assign({}, fixture, { name: name }));
    await p.waitForFunction(() => window.lpVideo && lpVideo.readyState >= 2, null, { timeout: 60000 });
  };
  await p.evaluate(() => {
    const v = JSON.parse(localStorage.getItem('vp-prefs.v1') || '{}');
    v.lpSpdMem299 = true;
    localStorage.setItem('vp-prefs.v1', JSON.stringify(v));
    const spd = {};
    for (let i = 0; i < 25; i++) spd['seed' + String(i).padStart(2, '0') + '|100|1'] = 1 + i * 0.01;
    localStorage.setItem('vp-lpspeeds.v1', JSON.stringify(spd));
  });
  await boot();
  await p.evaluate(() => { window.__vpRecentMax12836 = 25; });
  await openFile('mem-cap.mp4');
  await p.evaluate(() => window.__vpMemSpeed299(1.5));
  const heard = await p.waitForFunction(() => /full at 25 files/.test((document.getElementById('vpToast') || {}).textContent || ''), null, { timeout: 12000 }).then(() => true).catch(() => false);
  const said = await p.evaluate(() => (document.getElementById('vpToast') || {}).textContent || '');
  assert.ok(heard, 'the notice names the shelf\'s number rather than a second literal; it said ' + JSON.stringify(said));
  assert.match(said, /forgot the speed for seed00/, 'and it names the oldest file; it said ' + JSON.stringify(said));
  assert.deepEqual(errors, []);

  console.log('PASS the per-file speed, volume and EQ memories keep as many files as the shelf does (shelf ' + cap
    + ', three saves read the trim, oldest dropped first and reported, the notice follows the shelf to 25 and names the oldest file)');
}).catch((e) => { console.error(e); process.exitCode = 1; });
