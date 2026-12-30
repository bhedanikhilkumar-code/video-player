// What a guard prints when one of its assertions fails.
//
// Round 12880 (w16): the failure block a lane reads at the worst moment. Before this, a red guard printed node's
// internal frames first, then the AssertionError, then a sentence with the evidence glued onto it and cut to fit -
// "the refusal should say the tree changed: <the last 400 characters of land.py's output>" - then eight lines of node
// internals. The claim, the two values being compared and the place it happened were in three different blocks, and the
// evidence was truncated exactly where the decision was.
//
// This prints one block instead: what failed, both sides of the comparison, where they first differ, and where the whole
// value is. A first draft printed "first difference at character 0" when the two values had nothing in common: that line
// looked like information and was not, and a lane would have acted on it - so a pair with no common start prints the end
// of the long side instead, which is where the sentence the lane needs usually lives. Truncation is bounded rather than removed - a guard that fails on a large object must not print megabytes -
// but a bounded print is only honest if the reader can still decide, so a value too long to print whole is written to a
// file and its path is printed.
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const WIDTH = 240;      // how much of a value goes on one line
const AROUND = 60;      // how much either side of the first difference

const oneLine = (v) => String(v === undefined ? '' : v).replace(/\s+/g, ' ').trim();

function firstDifference(expected, got) {
  const a = oneLine(expected);
  const b = oneLine(got);
  let i = 0;
  while (i < a.length && i < b.length && a[i] === b[i]) i += 1;
  const from = Math.max(0, i - AROUND);
  return {
    at: i,
    expected: (from ? '...' : '') + a.slice(from, i + AROUND) + (i + AROUND < a.length ? '...' : ''),
    got: (from ? '...' : '') + b.slice(from, i + AROUND) + (i + AROUND < b.length ? '...' : ''),
  };
}

function spill(round, side, value) {
  const file = path.join(os.tmpdir(), 'guard-' + String(round).replace(/[^A-Za-z0-9_-]/g, '-') + '-' + side + '.txt');
  fs.writeFileSync(file, String(value));
  return file;
}

function fail(round, what, detail) {
  const d = detail || {};
  const out = ['', 'FAIL ' + round + ': ' + what];
  if (d.expected !== undefined || d.got !== undefined) {
    const e = oneLine(d.expected);
    const g = oneLine(d.got);
    // each side is bounded on its own: a short expected value is printed whole even when the other side is long
    const show = (v) => (v.length <= WIDTH ? v : v.slice(0, WIDTH) + ' ...(' + v.length + ' chars)');
    out.push('  expected: ' + show(e));
    out.push('  got:      ' + show(g));
    if (e.length > WIDTH || g.length > WIDTH) {
      const diff = firstDifference(d.expected, d.got);
      if (diff.at > 0) {
        out.push('  first difference at character ' + diff.at);
        out.push('    expected: ' + diff.expected);
        out.push('    got:      ' + diff.got);
      } else {
        // nothing in common: a first difference at character 0 says nothing, so print both ends of the long side
        const long = g.length > WIDTH ? g : e;
        out.push('  the two values have no common start; the long one ends: ...' + long.slice(-WIDTH));
      }
      out.push('  full values: ' + spill(round, 'expected', d.expected) + ' and ' + spill(round, 'got', d.got));
    }
  }
  if (d.at) out.push('  at:       ' + d.at);
  if (d.note) out.push('  note:     ' + d.note);
  console.error(out.join('\n'));
  process.exit(1);
}

// Round 12909 (w16): a guard that throws instead of asserting printed fifteen lines, six of them node internals, with the
// error and the place it happened on lines 5 and 6. The block above is for a red assertion; this is for the other way a
// guard goes wrong, and it says the one thing that matters at that moment - the guard is broken, not the app.
process.on('uncaughtException', (err) => {
  const round = process.env.VP_GUARD_ROUND || 'a guard';
  const stack = String((err && err.stack) || '');
  const frames = stack.split('\n')
    .filter((line) => /^\s+at /.test(line) && !/\(node:|node:internal/.test(line))
    .map((line) => line.trim().replace(/^at\s+/, ''));
  // The distinction this handler exists to make: an assertion that fails arrives here as an exception too, and calling
  // that "the guard is broken" would be worse than the fifteen lines it replaces - it would tell a lane the app is fine
  // when the app is exactly what failed. node's assert marks its own failures, so the two cases are told apart by that
  // mark and nothing else.
  const isAssertion = Boolean(err) && (err.code === 'ERR_ASSERTION' || err.name === 'AssertionError');
  if (isAssertion) {
    fail(round, oneLine(err.message) || 'an assertion failed',
      { expected: err.expected, got: err.actual, at: frames[0] || 'unknown' });
  }
  const out = ['', 'FAIL ' + round + ': the guard threw instead of asserting',
    '  ' + ((err && err.name) || 'Error') + ': ' + ((err && err.message) || String(err)),
    '  at: ' + (frames[0] || 'unknown')];
  if (frames.length > 1) out.push('  also at: ' + frames.slice(1, 3).join(' | '));
  out.push('  note: the guard is broken, not the app - no assertion ran');
  console.error(out.join('\n'));
  process.exit(1);
});

module.exports = { fail };
