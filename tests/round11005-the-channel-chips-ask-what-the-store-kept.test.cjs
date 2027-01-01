// Round 11005 (worker 11): the four per-channel chips said a value was remembered when the store kept a different one.
//
// Each chip (speed, quality, volume, captions) sets its value, saves through vpMergeSave467 and then asked the store only
// whether a row for the channel still existed. Round 9324 made that helper return what the store holds when the write is
// refused, so after a refused save the row is still there - with the device's old value. The chip then said "Speed 1.5x
// remembered for Lofi Girl" over a device that still held 1.25x, and a refused save of a channel with no row said nothing
// at all: no row to find, so no sentence and no storage warning either.
//
// Mutation check: drop the value comparison in chKept11005 and the refused-save case goes red; put one chip back on
// "the row exists" and that chip's assertion goes red.
const assert = require('node:assert/strict');
const vm = require('node:vm');
const html = require('./page-source.cjs')();

// The page has braces inside strings ("{c}" in every row) and apostrophes inside comments ("the person's choice"), so the
// matcher has to know a string and a comment when it sees one.
function closeOf(src, from, marker) {
  const open = src.indexOf('{', from);
  assert.ok(open > 0, 'expected a block after ' + marker);
  let depth = 0, q = null;
  for (let i = open; i < src.length; i++) {
    const c = src[i];
    if (q) {
      if (c === '\\') { i++; continue; }
      if (c === q) q = null;
      continue;
    }
    if (c === '/' && src[i + 1] === '/') { const nl = src.indexOf('\n', i); i = nl < 0 ? src.length : nl; continue; }
    if (c === '/' && src[i + 1] === '*') { const ce = src.indexOf('*/', i + 2); i = ce < 0 ? src.length : ce + 1; continue; }
    if (c === '"' || c === "'" || c === '`') { q = c; continue; }
    if (c === '{') depth++;
    else if (c === '}') { depth--; if (depth === 0) return i + 1; }
  }
  assert.fail('the block after ' + marker + ' never closed');
}
function block(src, marker) {
  const start = src.indexOf(marker);
  assert.ok(start >= 0, 'expected to find ' + marker);
  return src.slice(src.indexOf('{', start), closeOf(src, start, marker));
}
function decl(src, marker) {
  const start = src.indexOf(marker);
  assert.ok(start >= 0, 'expected to find ' + marker);
  return src.slice(start, closeOf(src, start, marker)).trim();
}

const helperSrc = decl(html, '  function chKept11005(') + '\n' + decl(html, '  function chNotKept11005(');

function sandbox() {
  const said = [];
  let warned = 0;
  const ctx = vm.createContext({
    window: { vpStorageWarning276: function () { warned++; } },
    toast: function (m) { said.push(String(m)); },
    said: said,
    warned: function () { return warned; }
  });
  vm.runInContext(helperSrc, ctx);
  return ctx;
}

// 1. What the helper answers, with the store holding the device's own value after a refused write.
const h = sandbox();
assert.equal(h.chKept11005('Lofi Girl', { 'Lofi Girl': 1.25 }, 1.5), false, 'a refused save over an existing 1.25x is not kept');
assert.equal(h.chKept11005('Lofi Girl', { 'Lofi Girl': 1.5 }, 1.5), true, 'a save the store took is kept');
assert.equal(h.chKept11005(null, {}, 1.5), false, 'a refused save of a new channel is not kept');
assert.equal(h.chKept11005('x', { x: true }, true), true, 'captions kept as a boolean');
h.chNotKept11005();
assert.equal(h.warned(), 1, 'a save the store did not take speaks the storage warning');

// 2. The speed chip, end to end: a refused save must not say "remembered".
function speedChip(saveImpl, held) {
  const said = [];
  const ctx = vm.createContext({
    toast: function (m) { said.push(String(m)); },
    toastFail9064: function (m) { said.push(String(m)); },
    T: function (x) { return x; },
    prefs: { speed: 1.5 },
    chSpeed: held,
    chSpeedFind: function (n) {
      n = (n || '').toLowerCase();
      const ks = Object.keys(ctx.chSpeed);
      for (let i = 0; i < ks.length; i++) if (ks[i].toLowerCase() === n) return ks[i];
      return null;
    },
    chSpeedSave: function () { ctx.chSpeed = saveImpl(ctx.chSpeed); },
    chSpeedRender: function () {},
    chSpeedClearPaint: function () {},
    chSpeedCurName: function () { return 'Lofi Girl'; },
    window: { vpStorageWarning276: function () { said.push('WARN'); } }
  });
  vm.runInContext(helperSrc, ctx);
  const body = block(html, 'chSpeedBtn.addEventListener("click", function ()');
  vm.runInContext('(function () ' + body + ')()', ctx);
  return said;
}

// The app's own store has no row for the channel and the device does: the save is refused, vpMergeSave467 returns what the
// device holds, and the row appears with the old value - the case the old chip read as "remembered".
const refused = speedChip(function () { return { 'Lofi Girl': 1.25 }; }, {});
assert.ok(!refused.some(function (m) { return m.indexOf('remembered') >= 0; }), 'a refused save over 1.25x must not claim 1.5x was remembered: ' + JSON.stringify(refused));
assert.ok(refused.indexOf('WARN') >= 0, 'a refused save speaks the storage warning: ' + JSON.stringify(refused));

const fresh = speedChip(function () { return {}; }, {});
assert.ok(!fresh.some(function (m) { return m.indexOf('remembered') >= 0; }), 'a refused save of a channel with no row must not claim it was remembered: ' + JSON.stringify(fresh));
assert.ok(fresh.indexOf('WARN') >= 0, 'and it speaks the storage warning: ' + JSON.stringify(fresh));

const took = speedChip(function (cur) { return Object.assign({}, cur); }, {});
assert.ok(took.some(function (m) { return m.indexOf('Speed 1.5x remembered for Lofi Girl.') >= 0; }), 'a save the store took still says remembered: ' + JSON.stringify(took));
assert.ok(took.indexOf('WARN') < 0, 'and does not warn: ' + JSON.stringify(took));

// 3. The other three chips ask the same question - one family, four sites.
const chips = [
  ['quality', 'chQualBtn.addEventListener("click", function ()', 'if (chQualFind(n)) toast('],
  ['volume', 'chVolBtn.addEventListener("click", function ()', 'if (chVolFind(n)) toast('],
  ['captions', 'chCcBtn.addEventListener("click", function ()', 'if (chCcFind(n)) toast(']
];
for (const chip of chips) {
  const body = block(html, chip[1]);
  assert.ok(body.indexOf('chKept11005(') > 0, chip[0] + ' chip asks what the store kept');
  assert.equal(body.indexOf(chip[2]), -1, chip[0] + ' chip no longer proves "remembered" by the row existing');
}
const speedBody = block(html, 'chSpeedBtn.addEventListener("click", function ()');
assert.ok(speedBody.indexOf('chKept11005(') > 0, 'speed chip asks what the store kept');

console.log('PASS the four per-channel chips say remembered only when the store kept the value');
