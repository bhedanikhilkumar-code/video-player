// Round 14964 (w12): a first paint gets its own budget.
//
// Measured on 2026-12-27: round14672, a guard on tests/round445-harness.cjs, went red three times in 14-17 s with
// `page.goto: Timeout 10000ms exceeded` when it shared the box with one other browser guard, and passed in 20 s alone. The
// harness set one blanket ten-second default for everything, so the first paint of a page and the click on a chip waited
// exactly as long. Two fixes were measured against it: giving boot its own budget moved the failure to the guard's own
// reload, and giving navigation its own budget (goto and reload, sixty seconds, domcontentloaded) made the same guard pass
// in 63 s beside two others.
//
// What this pins: every harness that drives a page gives navigation its own budget of at least sixty seconds, and keeps a
// finite default for actions so a missing element still fails fast.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '..');

const read = (f) => fs.readFileSync(path.join(root, 'tests', f), 'utf8');

const h445 = read('round445-harness.cjs');
const navBudget = [...h445.matchAll(/p\.(goto|reload)=\([^)]*\)=>\w+\([^;]*timeout:(\d+)/g)].map((m) => [m[1], Number(m[2])]);
assert.equal(navBudget.length, 2, 'round445-harness gives both goto and reload their own budget, and it says so in the file: ' + JSON.stringify(navBudget));
for (const [name, ms] of navBudget) {
  assert.ok(ms >= 60000, 'the ' + name + ' budget is at least sixty seconds, because three browsers at once push a first paint past ten: ' + ms);
}
assert.ok(/waitUntil:'domcontentloaded'/.test(h445), 'navigation waits for the document, not for every byte on the page');
const def445 = Number((h445.match(/setDefaultTimeout\((\d+)\)/) || [])[1]);
assert.ok(def445 > 0 && def445 <= 20000, 'the action default stays tight so a missing element fails fast: ' + def445);

const h538 = read('round538-harness.cjs');
const boot = h538.slice(h538.indexOf('const boot=async()'), h538.indexOf('const boot=async()') + 900);
const bootBudgets = [...boot.matchAll(/timeout:(\d+)/g)].map((m) => Number(m[1]));
assert.ok(bootBudgets.length >= 2, 'round538-harness gives boot its own budget on both the first paint and the ready flag: ' + JSON.stringify(bootBudgets));
for (const ms of bootBudgets) assert.ok(ms >= 60000, 'every boot budget is at least sixty seconds: ' + ms);
const gotoT = bootBudgets[0], waitT = bootBudgets[1];

console.log('ok: 445 nav budgets ' + JSON.stringify(navBudget) + ' with a ' + def445 + 'ms action default; 538 boot ' + gotoT + '/' + waitT + 'ms');
