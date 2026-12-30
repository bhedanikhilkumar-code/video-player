// Round 00000 (w3-storage sweep): a coarse-only run prints its verdict.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const src = fs.readFileSync(path.join(__dirname, 'round538-harness.cjs'), 'utf8');
const LINE = "console.log('PASS (coarse-pointer only) :: '+path.basename(process.argv[1]||'?')+' - every assertion passed in the coarse-pointer pass');";
assert.ok(src.includes(LINE), 'a coarse-only run prints PASS (coarse-pointer only) :: <guard> - every assertion passed in the coarse-pointer pass');
const start = src.indexOf('if(coarseOnly){');
const end = src.indexOf('else if(vwFine<=600');
assert.ok(start > 0 && end > start, 'the coarse-only branch is still there, followed by the fine pass branch');
const at = src.indexOf(LINE);
assert.ok(at > start && at < end, 'and the verdict line sits inside the coarse-only branch, not somewhere else in the file');
console.log('PASS a coarse-only run prints PASS (coarse-pointer only) :: <guard> once its pass has finished');
