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
// Round 14957 (w29): the merge is asked for through merge_with_ledger_refresh now (round w13's merge train passes merge_once
// to it), so the anchor is the call that really merges. This guard's subject is unchanged: where the release sits.
const mergeAt = src.indexOf('merge = merge_with_ledger_refresh(');
assert.ok(mergeAt > 0, 'the merge call is in the file');
const tail = src.slice(mergeAt);
// Round 12933 (w4): the release now prints a phase before it runs, so it is release_lock_phased. This guard's subject was
// never the function's name - it is where the release sits relative to the work - so the anchor accepts either name and
// every assertion below is unchanged.
const releaseAt = tail.search(/release_lock(?:_phased)?\(tok, landed=/);
// Round 12933 (w4): the claim clearing moved into release_claims_phased, which main() calls. The order this asserts is
// unchanged - the lock is back before the numbers are given back - so the anchor accepts either the inline call or the
// helper that now carries it.
const claimAt = tail.search(/clear_own_claim\(tok|release_claims_phased\(tok/);
const auditAt = tail.search(/report_ledger_gaps\(root\)/);
assert.ok(releaseAt > 0, 'the release is after the merge');
assert.ok(claimAt > releaseAt, 'and before the claim clearing: release at ' + releaseAt + ', claim at ' + claimAt);
assert.ok(auditAt === -1 || auditAt > releaseAt, 'and before the ledger audit: release at ' + releaseAt + ', audit at ' + auditAt);
console.log('PASS the lock goes back before the claim clearing and before the audit');
