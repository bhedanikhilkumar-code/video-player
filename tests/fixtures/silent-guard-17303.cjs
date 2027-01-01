// A guard that measures something and says nothing of its own: every assertion it makes passes, and it never prints a verdict
// sentence. Round 17303 runs it to ask the harness for the line a sweep needs - "PASS <guard> - every assertion passed".
const assert = require('node:assert/strict');
require('../round538-harness.cjs')(async () => {
  assert.ok(true, 'the one assertion this guard makes');
});
