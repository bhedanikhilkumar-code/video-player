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

module.exports = { fail };
