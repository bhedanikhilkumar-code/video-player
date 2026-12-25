// A one-line subject for the budget tool: it only requires the round538 harness.
//
// The harness refuses a directory with no index.html, so this file is measurable from the tree and unmeasurable from
// tests/ - which is exactly the difference scripts/guard-budget.py had to learn. It launches no browser and reads no
// bundle, so a bundle rename cannot rot it.
require('../round538-harness.cjs');
console.log('HARNESS-ROOT-OK ' + process.cwd());
