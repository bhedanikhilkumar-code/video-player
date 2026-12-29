// Round 14630 (lane w13), from main's measurement: a landing ran 72 or 83 guards on a round that changed one function, and
// the whole suite is 348 guards that name land.py alone. A landing is the regression net, not the full sweep: it runs a slice
// chosen by its own round number, and the sweep advances an offset so nothing stays unchecked. The line says how many of how
// many ran, which slice it was, and that the rest belong to the sweep.
const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const root = path.join(__dirname, '..');

function drive(call) {
  const script = `
import importlib.util, json
spec = importlib.util.spec_from_file_location("land", "scripts/land.py")
m = importlib.util.module_from_spec(spec)
spec.loader.exec_module(m)
print(json.dumps(${call}))
`;
  const file = path.join(os.tmpdir(), 'slice2-' + process.pid + '-' + Math.random().toString(16).slice(2) + '.py');
  fs.writeFileSync(file, script);
  const out = execFileSync('python3', [file], { cwd: root, encoding: 'utf8' });
  return JSON.parse(out.trim().split('\n').pop());
}

const items = Array.from({ length: 20 }, (_, i) => ['/t/' + i, 'tests/g' + i + '.test.cjs', '']);

// a slice of eight, and a line that says so
{
  const out = drive("m.guard_slice(" + JSON.stringify(items) + ", 0)");
  assert.equal(out[0].length, 8, 'eight guards run (' + JSON.stringify(out[0].length) + ')');
  assert.ok(/8 of 20/.test(out[1]), 'the line says how many of how many (' + out[1] + ')');
  assert.ok(/slice 0/.test(out[1]), 'and which slice (' + out[1] + ')');
}

// a different round number takes a different slice, so coverage moves
{
  const a = drive("m.guard_slice(" + JSON.stringify(items) + ", 0)")[0].map(x => x[1]);
  const b = drive("m.guard_slice(" + JSON.stringify(items) + ", 9)")[0].map(x => x[1]);
  assert.notDeepEqual(a, b, 'two round numbers take different slices');
}

// a set smaller than the slice runs whole, with no line
{
  const small = items.slice(0, 3);
  const out = drive("m.guard_slice(" + JSON.stringify(small) + ", 7)");
  assert.equal(out[0].length, 3, 'a small set runs whole (' + JSON.stringify(out[0].length) + ')');
  assert.equal(out[1], '', 'and prints no slice line (' + JSON.stringify(out[1]) + ')');
}

console.log('PASS the guard sample is a rotating slice and the sweep owns the rest');
