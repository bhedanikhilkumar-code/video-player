// Round 14615 (w2): the restore chip's age is rounded down, and a stamp in the future is not called "just now".
const path = require('path');
const assert = require('assert');
const pageSource = require('./page-source.cjs');

const root = path.resolve(__dirname, '..');
const named = pageSource.namedScripts(root).filter((n) => /^app-1\.[0-9a-f]{10}\.js$/.test(n));
assert.ok(named.length > 0, 'the page names no app-1 bundle');
const src = pageSource(root);

function sliceFunction(name) {
  const start = src.lastIndexOf('function ' + name + '(');
  assert.ok(start >= 0, 'no ' + name + ' in the assembled page');
  const i = src.indexOf('{', start);
  let depth = 0;
  for (let j = i; j < src.length; j++) {
    if (src[j] === '{') depth++;
    else if (src[j] === '}') { depth--; if (depth === 0) return src.slice(start, j + 1); }
  }
  assert.fail('could not delimit ' + name);
}

const whenSource = sliceFunction('restoreWhen13740');
const dayDiffSource = sliceFunction('vpDayDiff8777');
const dayDateSource = sliceFunction('vpDayDate8777');

const stubs = { T: (x) => x, Date, Math, String, Number, JSON, Array, Object, RegExp, prefs: { lang: 'en' } };
const scope = new Proxy(stubs, {
  has: () => true,
  get: (t, k) => (k in t ? t[k] : (typeof k === 'string' ? () => undefined : undefined)),
  set: (t, k, v) => { t[k] = v; return true; },
});
const wrap = (s, name) => new Function('__s', 'with (__s) { ' + s + '\nreturn ' + name + '; }')(scope);
const restoreWhen = wrap(whenSource, 'restoreWhen13740');
stubs.vpDayDiff8777 = wrap(dayDiffSource, 'vpDayDiff8777');
stubs.vpDayDate8777 = wrap(dayDateSource, 'vpDayDate8777');

const now = Date.now();
const ago = (ms) => restoreWhen(now - ms);
const MIN = 60 * 1000, HOUR = 60 * MIN;

// an age is rounded down: the first minute is "just now", and the second hour is still "1 hour ago"
assert.strictEqual(ago(30 * 1000), 'just now',
  'half a minute is not a minute: the chip said ' + JSON.stringify(ago(30 * 1000)) + ' 30 seconds after the action');
assert.strictEqual(ago(59 * 1000), 'just now',
  '59 seconds is not a minute: the chip said ' + JSON.stringify(ago(59 * 1000)));
assert.strictEqual(ago(60 * 1000), '1 minute ago', 'a full minute is a minute, got ' + JSON.stringify(ago(60 * 1000)));
assert.strictEqual(ago(90 * MIN), '1 hour ago',
  '90 minutes is one hour, not two: the chip said ' + JSON.stringify(ago(90 * MIN)));
assert.strictEqual(ago(119 * MIN), '1 hour ago', '119 minutes is one hour, got ' + JSON.stringify(ago(119 * MIN)));
assert.strictEqual(ago(120 * MIN), '2 hours ago', 'two hours is two hours, got ' + JSON.stringify(ago(120 * MIN)));

// a stamp in the future is not an age: it says the day, never "just now"
const future = now + 2 * HOUR;
const saidFuture = restoreWhen(future);
assert.notStrictEqual(saidFuture, 'just now',
  'a stamp two hours in the future was called ' + JSON.stringify(saidFuture) + ', which says the action just happened');
const sameDay = new Date(future).toDateString() === new Date(now).toDateString();
if (sameDay) {
  assert.strictEqual(saidFuture, 'today', 'a stamp later today says the day it is, got ' + JSON.stringify(saidFuture));
} else {
  assert.notStrictEqual(saidFuture, 'today', 'a stamp on another day does not say today, got ' + JSON.stringify(saidFuture));
}

// the ordinary ages are unchanged
assert.strictEqual(ago(5 * MIN), '5 minutes ago', 'five minutes, got ' + JSON.stringify(ago(5 * MIN)));
assert.strictEqual(ago(3 * HOUR), '3 hours ago', 'three hours, got ' + JSON.stringify(ago(3 * HOUR)));
assert.strictEqual(ago(26 * HOUR), '26 hours ago', 'a day and two hours is 26 hours in this chip, got ' + JSON.stringify(ago(26 * HOUR)));
console.log('ok - the restore chip rounds the age down and never calls a future stamp "just now" (' + named[0] + ')');
