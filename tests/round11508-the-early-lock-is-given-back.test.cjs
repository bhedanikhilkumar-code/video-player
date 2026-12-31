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
// Round 16981 (w4): the call gained a keyword (`wait=LOCK_RETRY_WAIT`) and the exact-string anchor stopped matching. The order
// inside the early block is the subject, not the argument list, so the anchor is the call's shape.
const _acq = src.slice(early).match(/acquire_lock\(tok, args\.branch[^\n]*\)/);
const acq = _acq ? early + _acq.index : -1;
// Round 12933 (w4): the release now prints a phase before it runs, so it is release_lock_phased. This guard's subject was
// never the function's name - it is where the release sits relative to the work - so the anchor accepts either name and
// every assertion below is unchanged.
const REG_AT = /atexit\.register\(release_lock(?:_phased)?, tok\)/;
const findReg = (from) => { const m = src.slice(from).match(REG_AT); return m ? from + m.index : -1; };
const reg = findReg(early);
assert.ok(early > 0, 'the early lock block is there');
assert.ok(acq > early, 'the acquire is in the early block: ' + early + ' < ' + acq);
assert.ok(reg > acq, 'the release is registered there too, above any stop that can follow it: ' + acq + ' < ' + reg);
const all = src.match(/atexit\.register\(release_lock(?:_phased)?, tok\)/g) || [];
assert.equal(all.length, 2, 'registered once in the early block and once for the older path, not twice in one flow: ' + all.length);
// Round 13444: the take is found by the function that takes it, not by its sentence. Rule 68 - a comment near the top of
// land.py mentions "took the landing lock" too, so a phrase search from the top of the file landed in that comment and the
// 900-character window then measured the distance to the register in another function entirely. The window was a proxy for
// "the same block"; the function is the block, and it says what it means.
const fnAt = src.indexOf('\ndef acquire_lock(');
const fnEnd = fnAt < 0 ? -1 : src.indexOf('\ndef ', fnAt + 1);
const acquireFn = fnAt < 0 ? '' : src.slice(fnAt, fnEnd < 0 ? src.length : fnEnd);
const takeInFn = acquireFn.search(/print\('land: took the landing lock/);
const regInFn = acquireFn.search(REG_AT);
assert.ok(fnAt > 0, 'acquire_lock is still the function that takes the lock');
assert.ok(takeInFn > 0 && regInFn > takeInFn,
  'the release is registered in the take itself, under the same condition that takes the lock');
console.log('PASS the early acquire registers its release above it (acquire ' + acq + ' < register ' + reg + ')');
