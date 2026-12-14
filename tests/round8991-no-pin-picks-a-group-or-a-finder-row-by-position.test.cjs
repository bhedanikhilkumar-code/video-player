// Round 8991: three pins in this lane went red in one day because they found a row or a group by where it
// sat. round8412 read "the last group in the list" and broke the moment round 9215 added a group; 8402 and
// 8405 broke because a new group changed which row a name resolved to. A pin that says "the last group" or
// "the first row" is asserting a position any new row can break, so the pin should say what it is looking
// for instead.
//
// This is the guard for that rule: no pin may pick a finder group caption or a finder row by index. It reads
// the suite, so the next pin that does it is caught where it is written rather than on main a day later. It
// proves it can fail by checking a line of its own making first.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const SEL = /(vp-pal-grp|vp-pal-item)/;
const IDX = /(\[\s*\d+\s*\]|\.at\(\s*-?\d+\s*\)|length\s*-\s*1)/;

// Round 9526's pin finds its row by name: it filters the rows on their aria-label and takes the first
// match. The [0] there is the end of a named lookup, not a position, so the filter/find result is
// taken out of the line before the index rule looks at it. A [0] on a raw query result is still
// reported, which is what the sample assertions below hold.
const NAMED = /\.(?:filter|find)\(.*\)\s*\[\s*\d+\s*\]/g;

function offendersIn(source, name) {
  const out = [];
  source.split('\n').forEach((line, i) => {
    const bare = line.replace(NAMED, '.namedLookup');
    if (!SEL.test(bare) || !IDX.test(bare)) return;
    if (/^\s*(\/\/|\*)/.test(line)) return;
    out.push(name + ':' + (i + 1) + ' ' + line.trim().slice(0, 100));
  });
  return out;
}

// The guard can fail: a line that picks a group caption by position is reported.
const sample = "const f = caps()[caps().length - 1];\nconst g = [...document.querySelectorAll('#vpPalList .vp-pal-grp')][0];\nconst r = document.querySelectorAll('#vpPalList .vp-pal-item')[2];";
assert.equal(offendersIn(sample, 'sample').length, 2, 'the guard reports each positional lookup on a finder group or row');
// And it leaves an honest lookup alone.
assert.equal(offendersIn("const f = caps().find((x) => x.label === 'Features');", 'sample').length, 0, 'a named lookup is not reported');
assert.equal(offendersIn("const row = document.querySelector('#vpPalList .vp-pal-item');", 'sample').length, 0, 'the top row itself is not reported');

const dir = __dirname;
const files = fs.readdirSync(dir).filter((f) => f.endsWith('.cjs') && f !== path.basename(__filename));
const offenders = [];
files.forEach((f) => {
  const src = fs.readFileSync(path.join(dir, f), 'utf8');
  offendersIn(src, f).forEach((o) => offenders.push(o));
});
assert.deepEqual(offenders, [], 'no pin finds a finder group or row by position: ' + offenders.join(' | '));
console.log('PASS no pin finds a finder group or a finder row by where it sits (' + files.length + ' files read)');
