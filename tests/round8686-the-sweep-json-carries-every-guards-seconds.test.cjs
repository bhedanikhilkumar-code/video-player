// Round 8686: the sweep's JSON named the reds, the slow and the timed-out, and carried no times at all - so a lane could see that
// nothing was red and still not know which guard is the reason its gate does not fit inside the wall. A slow guard is what makes a
// gate too big, and the sweep is the only place that sees every guard, so every guard's seconds now travel with its name.
// This runs the real sweep on three guards and reads the document it prints.
const assert = require('assert');
const {execFileSync} = require('child_process');

const out = execFileSync('python3', ['scripts/sweep-guards.py', '--no-browser', '--limit', '3', '--json', '--timeout', '30'],
  {cwd: process.cwd(), encoding: 'utf8', env: Object.assign({}, process.env, {NODE_PATH: '/tmp/deps4/node_modules'})});
const d = JSON.parse(out.trim().split('\n').slice(-1)[0].startsWith('{') ? out : out);

// 1. Every guard that ran is listed with its seconds.
assert.ok(Array.isArray(d.guards), 'no guards list in the payload');
assert.strictEqual(d.guards.length, d.ran, 'the payload ran ' + d.ran + ' and lists ' + d.guards.length);
for (const g of d.guards) {
  assert.ok(typeof g.guard === 'string' && g.guard.startsWith('tests/'), 'a guard row has no name: ' + JSON.stringify(g));
  assert.ok(typeof g.seconds === 'number' && g.seconds >= 0, 'a guard row has no seconds: ' + JSON.stringify(g));
  assert.ok(typeof g.budget === 'number', 'a guard row has no budget: ' + JSON.stringify(g));
}
console.log('PASS every one of the ' + d.guards.length + ' guards that ran carries its seconds: ' + d.guards.map((g) => g.seconds.toFixed(2)).join(', '));

// 2. The browser list is there even when no browser guard ran, so a consumer can rely on the key.
assert.ok(Array.isArray(d.browser), 'no browser list in the payload');
assert.strictEqual(d.browser.length, d.browser_ran, 'the browser list has ' + d.browser.length + ' rows for ' + d.browser_ran + ' run');

// 3. The lists anything already reading this depended on are unchanged.
for (const k of ['ran', 'ok', 'red', 'slow', 'timed_out', 'box', 'browser_ran', 'browser_red']) {
  assert.ok(k in d, 'the payload lost ' + k);
}
console.log('PASS the red, slow, timed-out, box and browser keys are all still there, and the browser list is present when empty');
