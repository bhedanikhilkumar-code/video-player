// GUARD-BUDGET: 40 s
// Round w13, from main and w8's measurement: a landing's guard sample is eight, not twenty-four.
//
// w8 measured one landing's sample at about 24 guards x 20-25 s = 8-10 minutes on one CPU, against an 8 s gate. The cap was
// max(GUARD_SAMPLE=24, GUARDS_PER_ROUND * rounds), so the per-round number a lane reads never bound a single-round landing.
// This asks the landing what it will sample: eight for one round, and eight per round for a stack.
const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const path = require('node:path');

const ROOT = path.resolve(__dirname, '..');
const land = path.join(ROOT, 'scripts', 'land.py');
const probe = [
  'import importlib.util, sys',
  'spec = importlib.util.spec_from_file_location("land", sys.argv[1])',
  'land = importlib.util.module_from_spec(spec); spec.loader.exec_module(land)',
  'one = max(land.GUARD_SAMPLE, land.GUARDS_PER_ROUND * 1)',
  'three = max(land.GUARD_SAMPLE, land.GUARDS_PER_ROUND * 3)',
  'print("SAMPLE %d %d %d %d" % (land.GUARD_SAMPLE, land.GUARDS_PER_ROUND, one, three))',
  ''
].join('\n');
const out = execFileSync('python3', ['-c', probe, land], { encoding: 'utf8', timeout: 30000 });
const m = /SAMPLE (\d+) (\d+) (\d+) (\d+)/.exec(out);
assert.ok(m, 'the landing must report its sample caps: ' + out);
const [, base, perRound, one, three] = m.map(Number);
// A landing may set the per-round number lower than the default (my own lanes run two), so the cap is bounded, not fixed:
// what must hold is that one round never samples more than eight, and a stack never more than eight per round.
assert.ok(one <= 8,
  'a single-round landing must sample at most eight guards - w8 measured twenty-four at 20-25 s each, 8-10 minutes of a '
  + 'landing whose gate is 8 s. The landing reports base ' + base + ', per round ' + perRound + ', one round ' + one);
assert.ok(three <= 24, 'a three-round stack samples at most eight per round: ' + out);
assert.ok(three >= one, 'a stack never samples less than one round does: ' + out);

console.log('ok - a landing samples at most eight guards, and a stack scales from there');
