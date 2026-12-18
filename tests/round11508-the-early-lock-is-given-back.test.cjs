// Round 11508 (worker 4), from main and my own leaked lock: the early acquire in 11506 takes the lock before the prep, but the
// atexit that gives the lock back was registered only at the main-flow acquire further down, so a call that stopped between
// the two exited still holding it. One leaked that way at 04:26:38 and every lane would have waited out the stale threshold.
//
// This pins the source order - the release registered inside the early block, above the acquire, and registered once - which
// is what makes every exit from that block give the lock back. The behavioural proof, a real entry path that takes the lock
// and is refused at the prep, is a probe in its own round; it is too slow to be this landing's test because it waits for the
// real lock like a landing does.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const src = fs.readFileSync(path.join(root, 'scripts', 'land.py'), 'utf8');
const early = src.indexOf('if _contends and not args.check_only and not args.gate_only and not args.from_gate:');
const acq = src.indexOf('acquire_lock(tok, args.branch, root=root, units=_units)', early);
const reg = src.indexOf('atexit.register(release_lock, tok)', early);
assert.ok(early > 0, 'the early lock block is there');
assert.ok(acq > early, 'the acquire is in the early block: ' + early + ' < ' + acq);
assert.ok(reg > acq, 'the release is registered there too, above any stop that can follow it: ' + acq + ' < ' + reg);
const all = src.match(/atexit\.register\(release_lock, tok\)/g) || [];
assert.equal(all.length, 2, 'registered once in the early block and once for the older path, not twice in one flow: ' + all.length);
const mainFlow = src.indexOf('if not _held_early and _contends:');
assert.ok(mainFlow > 0 && src.indexOf('atexit.register(release_lock, tok)', mainFlow) > mainFlow,
  'the older acquire registers its own release under the same condition that takes it');
console.log('PASS the early acquire registers its release above it (acquire ' + acq + ' < register ' + reg + ')');
