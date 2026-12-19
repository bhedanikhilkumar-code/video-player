// Round 12456 (worker 4), from main and w13: a bundle round's arithmetic is about 208 s against a shell of about 116, so the
// merge lands at the wall and whatever follows it is dropped - which for every bundle landing was the lock release. The lock is
// the only thing after the merge that blocks another lane, so it goes back first: before the claim clearing, before the audit,
// before the branch delete.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const src = fs.readFileSync(path.join(root, 'scripts', 'land.py'), 'utf8');
// From the first real merge call, not the sentence that describes it.
const mergeAt = src.indexOf('merge = merge_once(');
assert.ok(mergeAt > 0, 'the merge call is in the file');
const tail = src.slice(mergeAt);
const releaseAt = tail.search(/release_lock\(tok, landed=/);
const claimAt = tail.search(/clear_own_claim\(tok/);
const auditAt = tail.search(/report_ledger_gaps\(root\)/);
assert.ok(releaseAt > 0, 'the release is after the merge');
assert.ok(claimAt > releaseAt, 'and before the claim clearing: release at ' + releaseAt + ', claim at ' + claimAt);
assert.ok(auditAt === -1 || auditAt > releaseAt, 'and before the ledger audit: release at ' + releaseAt + ', audit at ' + auditAt);
console.log('PASS the lock goes back before the claim clearing and before the audit');
