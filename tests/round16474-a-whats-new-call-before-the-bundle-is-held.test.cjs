// GUARD-BUDGET: 10 s - measured 0.2 s in this box's own pool on 2026-12-30 (one file read and one script run), plus margin.
// Round 16474 (w13), from main: the what's-new shim exists from the first moment the document parses.
//
// app-1 defines window.__vpWnew283 at 50.3% of a 12.6 MB bundle, and 725 call sites use it from a load-time timer, unguarded. So
// one throw before that definition - a boot line reading a property of something the guard path left undefined - becomes 725
// "window.__vpWnew283 is not a function" errors and the page never reaches ready. The lander's smoke passes on the same tree,
// which is how a guard-path break reads as a product break and stops every lane.
//
// This runs the page's FIRST inline script in a sandbox, the way a browser runs it before any bundle, and asks what a lane asks:
// does the call work before app-1 has parsed, and does it reach the real function exactly once when it arrives.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const ROOT = path.resolve(__dirname, '..');
// Round 16935 (w4): the raw page comes through the helper, as 9351 requires - this guard runs the first inline script, which
// the assembled page no longer carries.
const page = require('./page-source.cjs').raw(ROOT);
const open = page.indexOf('<script>');
assert.ok(open >= 0, 'index.html should open with an inline script');
const close = page.indexOf('</script>', open);
assert.ok(close > open, 'the first inline script should be closed');
const first = page.slice(open + '<script>'.length, close);

// A browser's shape, and a clock the test drives: nothing here waits on real time.
const timers = [];
const sandbox = {
  console,
  setTimeout: (fn) => { timers.push(fn); return timers.length; },
  clearTimeout: () => {},
  setInterval: (fn) => { timers.push(fn); return timers.length; },
  clearInterval: () => {},
  document: { addEventListener: () => {}, readyState: 'loading' },
};
sandbox.window = sandbox;
sandbox.globalThis = sandbox;
vm.createContext(sandbox);
vm.runInContext(first, sandbox, { filename: 'index.html first script' });

assert.equal(typeof sandbox.__vpWnew283, 'function',
  'the first script should install a what\'s-new function, so a call before app-1 parses is held instead of throwing');

// A call from before app-1 has parsed: this is the 725-call shape.
sandbox.__vpWnew283('Focus resumes only its paused source', '#ctl-focus');
sandbox.__vpWnew283('Type the subtitle timing', '#lpSubTypedIn');

// app-1 arrives, half way through the bundle, and defines the real function.
const got = [];
sandbox.__vpWnew283 = function (name, sel, order) { got.push([name, sel, order]); };

// The shim pumps itself; run the clock it asked for.
for (let i = 0; i < 5 && timers.length; i++) {
  const due = timers.splice(0, timers.length);
  for (const fn of due) { try { fn(); } catch (e) { /* a pump that throws is the finding below */ } }
}
assert.deepEqual(got, [['Focus resumes only its paused source', '#ctl-focus', undefined], ['Type the subtitle timing', '#lpSubTypedIn', undefined]],
  'the calls made before app-1 parsed should reach the real function, in order and exactly once, got ' + JSON.stringify(got));

// And a call after it goes straight through: the shim does not keep a copy.
got.length = 0;
sandbox.__vpWnew283('Subtitle timing remembered per file', '#lpSubSync');
assert.deepEqual(got, [['Subtitle timing remembered per file', '#lpSubSync', undefined]],
  'a call made after app-1 parsed should reach it once and only once, got ' + JSON.stringify(got));

console.log('round 16474: the what\'s-new shim holds calls from the first moment the document parses, hands them to the real '
  + 'function once, and stops holding once it exists');
