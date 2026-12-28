// Round 13581 (w2), from main: the CI gate does not cancel a run in flight.
//
// A cancelled shard is not a pass and not a failure - it is a shard nobody counted, and it made two runs look like a
// 40 per cent improvement when 23 of the 61 failures had simply never run. The policy is stated as an effect: no event may
// make an in-flight run cancel itself, so `false` is the only value that satisfies it and any expression that is true for
// push fails here. The group key must still keep a merge and a scheduled gate apart, so a cron does not queue behind a
// merge it has nothing to do with.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const yml = fs.readFileSync(path.join(process.cwd(), '.github', 'workflows', 'ci.yml'), 'utf8');
const lines = yml.split('\n');

const at = lines.findIndex((l) => /^concurrency:\s*$/.test(l));
assert.notEqual(at, -1, 'the workflow declares a concurrency block');

let group = null;
let cancel = null;
for (const line of lines.slice(at + 1)) {
  if (line.trim() && !/^\s/.test(line)) break;          // the block ended
  const m = line.match(/^\s+([a-z-]+):\s*(.*)$/);
  if (!m) continue;
  if (m[1] === 'group') group = m[2].trim();
  if (m[1] === 'cancel-in-progress') cancel = m[2].trim();
}
assert.ok(group, 'the concurrency block names a group');
assert.ok(cancel !== null, 'the concurrency block says whether it cancels in progress');

// The effect, not the text: `false` is the only value that never cancels an in-flight run. An expression that is true for
// push - which is what this workflow used to carry - ends a running suite and leaves the shards it never reached uncounted.
assert.equal(cancel, 'false',
  'no event may cancel a run in flight, because a cancelled shard cannot be counted: ' + cancel);

// A merge and a scheduled gate must not share a group, or the cron queues behind a merge it has nothing to do with.
assert.match(group, /github\.event_name/,
  'the group separates a push run from a scheduled one: ' + group);
assert.match(group, /'merge'/,
  'a push run gets its own group name: ' + group);

console.log('ok: the gate does not cancel a run in flight, and a merge and a cron do not share a group');
