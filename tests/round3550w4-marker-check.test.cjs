// Round 3550 (worker 4): the marker check has to be trustworthy before other lanes run it, so it
// is tested on crafted inputs as well as on the last real merge in this history.
const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const path = require('node:path');

(async () => {
  const mod = await import(path.join(__dirname, '..', 'scripts', 'check-markers.mjs'));

  const base = [
    '/* Round 100 (worker 2): first thing */',
    'body { color: red }',
    '/* Round 200: second thing */',
    '/* Round 200: second thing, again */',
    '/* Round 300 (worker 4): third thing */',
  ].join('\n');
  const head = [
    '/* Round 100 (worker 2): first thing */',
    'body { color: red }',
    '/* Round 200: second thing */',
  ].join('\n');

  const markers = mod.extractMarkers(base);
  assert.equal(markers.length, 4, 'extractMarkers counts every marker occurrence');
  assert.deepEqual(markers.map((m) => m.key), ['Round 100 (worker 2)', 'Round 200', 'Round 200', 'Round 300 (worker 4)']);

  const lost = mod.lostMarkers(base, head);
  assert.deepEqual(lost.map((m) => m.key), ['Round 300 (worker 4)'], 'the marker that vanished is named once');
  assert.equal(lost[0].line, 5, 'it carries the line it used to be on');

  const bad = mod.report(base, head, { base: 'a', head: 'b' });
  assert.equal(bad.ok, false);
  assert.match(bad.lines[0], /^FAIL: 1 round markers/);
  assert.match(bad.lines[1], /Round 300 \(worker 4\) \(was line 5\)/);

  const good = mod.report(base, base, { base: 'a', head: 'b' });
  assert.equal(good.ok, true, 'an unchanged file loses nothing');
  assert.match(good.lines[0], /^PASS: all 4 round markers/);

  const grown = mod.report(head, base, { base: 'b', head: 'a' });
  assert.equal(grown.ok, true, 'markers added in the second ref are not losses');

  let lastMerge = '';
  try { lastMerge = execFileSync('git', ['log', '--merges', '-1', '--format=%H'], { encoding: 'utf8' }).trim(); } catch (e) { lastMerge = ''; }
  if (!lastMerge) {
    console.log('SKIP: no merge commit in this history, so the command line path was not exercised');
  } else {
    let out = '';
    let code = 0;
    try {
      out = execFileSync(process.execPath, [path.join(__dirname, '..', 'scripts', 'check-markers.mjs'), `${lastMerge}^1`, lastMerge], { encoding: 'utf8' });
    } catch (e) {
      out = String(e.stdout || '');
      code = e.status == null ? 1 : e.status;
    }
    assert.ok(/^(PASS|FAIL|SKIP):/.test(out.trim()), 'the command line prints a verdict, got: ' + JSON.stringify(out.slice(0, 120)));
    assert.ok(code === 0 || code === 1, 'the command line exits 0 or 1, not ' + code);
  }

  console.log('PASS 3550: the marker check names a lost marker with its old line, and ignores added ones');
})();
