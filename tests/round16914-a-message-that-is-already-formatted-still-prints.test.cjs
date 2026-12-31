// GUARD-BUDGET: 30 s
// Round 16914 (w4): a message that is already formatted prints as it is instead of killing the landing.
//
// move_tree_onto printed `said % tip[:8]`, so every caller had to hand it a format string with exactly one placeholder. 16906 fixed
// the caller that broke that; this is the function holding up, because the next caller will make the same mistake - and the raise
// happens after the tree has already moved, which is the worst moment for a landing to die.
//
// Drives move_tree_sentence three ways: a format string gets the sha substituted, a message with the tip already substituted prints
// as it is, and a message with a stray % prints as it is. The tree-moving function itself is driven too, with a fake git, to show
// the line it prints for each shape and that it returns.
const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const path = require('node:path');
const ROOT = path.resolve(__dirname, '..');

const driver = `
import json, sys
sys.path.insert(0, ${JSON.stringify(path.join(ROOT, 'scripts'))})
import land

out = {}
fn = getattr(land, 'move_tree_sentence', None)
out['present'] = fn is not None
if fn is not None:
    out['template'] = fn('land: moved the tree to %s, before the re-apply', 'a' * 40)
    out['already'] = fn('land: moved the tree to aaaaaaaa, before the re-apply', 'a' * 40)
    out['stray'] = fn('land: 100% of the tree moved, before the re-apply', 'a' * 40)
    out['two'] = fn('land: %s and %s', 'a' * 40)

# the function that actually moves the tree: a fake git, and the line it prints for an already-formatted message
said = []
class R:
    returncode = 0
    stdout = ''
    stderr = ''
land.git_fetch = lambda *a, **k: None
land.subprocess = type('S', (), {'run': staticmethod(lambda *a, **k: R())})
land.print = lambda *a, **k: said.append(' '.join(str(x) for x in a))
try:
    ret = land.move_tree_onto('/tmp', 'b' * 40, 'land: moved the tree to bbbbbbbb already')
    out['move_ok'] = bool(ret)
except Exception as e:
    out['move_ok'] = type(e).__name__
out['said'] = said
print('RESULT ' + json.dumps(out))
`;

const out = execFileSync('python3', ['-c', driver], { encoding: 'utf8' });
const m = out.match(/RESULT (\{.*\})/);
assert.ok(m, 'the probe should report every shape: ' + out.slice(-600));
const v = JSON.parse(m[1]);

assert.equal(v.present, true, 'the line is a function of its own, so it can be held to its contract: ' + JSON.stringify(v));
assert.equal(v.template, 'land: moved the tree to aaaaaaaa, before the re-apply',
  'a format string gets the sha substituted, exactly as before: ' + String(v.template));
assert.equal(v.already, 'land: moved the tree to aaaaaaaa, before the re-apply',
  'a message with the tip already substituted prints as it is instead of raising: ' + String(v.already));
assert.equal(v.stray, 'land: 100% of the tree moved, before the re-apply',
  'and a message with a stray % prints as it is, because that is a message and not a format string: ' + String(v.stray));
assert.equal(v.two, 'land: %s and %s',
  'a message with more placeholders than arguments prints as it is rather than raising: ' + String(v.two));
assert.equal(v.move_ok, true,
  'the tree-moving function returns for an already-formatted message instead of dying after it moved the tree: ' + JSON.stringify(v.move_ok));
assert.deepEqual(v.said, ['land: moved the tree to bbbbbbbb already'],
  'and it printed that message once, as it was: ' + JSON.stringify(v.said));

console.log('ok - a format string is substituted, an already-formatted message and a stray % print as they are, and the landing survives');
