// Round 8970: the stack's restore line named `rounds`, a local of a different function, so every --stack landing raised
// NameError before its first prep ran. Round 8962 put that line in; one round later the stack path was dead on main.
//
// This pins the shape rather than the behaviour: the line that sets _STACK_RESTORE must read the stack's rounds from
// args, and the enclosing function must not contain a bare `for r in rounds`. A behavioural proof needs a real two-round
// stack end to end, which is its own round; what is here is the cheap half that would have caught this before a lane did.
const assert = require('assert');
const fs = require('fs');
const path = require('path');

const file = process.env.VP_LAND_PY || path.join(__dirname, '..', 'scripts', 'land.py');
const source = fs.readFileSync(file, 'utf8');

const at = source.indexOf("globals()['_STACK_RESTORE'] = (root,");
assert.ok(at > -1, 'the stack restore line should be there at all: ' + file);

const line = source.slice(at, source.indexOf('\n', at));
assert.ok(/args\.rounds/.test(line),
  'the restore line must read the stack rounds from args: ' + line.trim());
assert.ok(!/for r in rounds\b/.test(line),
  'the restore line must not read a bare `rounds` - that name lives in another function: ' + line.trim());

const start = source.lastIndexOf('\ndef ', at);
const body = source.slice(start, at + 4000);
const bare = body.split('\n').filter((l) => /for r in rounds\b/.test(l));
assert.deepStrictEqual(bare, [], 'no line in the stack function may read a bare `rounds`: ' + bare.join(' | '));

console.log('round 8970: the stack restore line reads its rounds from args');
