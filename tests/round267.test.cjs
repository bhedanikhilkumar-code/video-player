// Run: node tests/round267.test.cjs. No dependencies.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');
const html = fs.readFileSync(path.join(__dirname, '../index.html'), 'utf8');
function grab(ctx, name) {
  const start = html.indexOf('function ' + name + '(');
  assert.ok(start >= 0, name + ' must exist');
  vm.runInContext(html.slice(start, html.indexOf('\n', start)), ctx);
}
// Volume ceiling: effVol never exceeds the ceiling, ignores unknown values, and the night cap
// still wins over both. Round 8477 moved the night cap out of effVol into
// window.__vpNightCap8477, which the live function calls and which the slice does not carry; the
// context runs the real cap line from index.html rather than a stub, so the night rules are still
// the app's own code and every original assertion below is unchanged.
{
  const ctx = vm.createContext({ prefs: { volume: 90, nightVol: 0, volCeil: 100 }, nightOn: () => false, window: {} });
  const capAt = html.indexOf('window.__vpNightCap8477 = function');
  assert.ok(capAt >= 0, 'the night cap helper must exist');
  vm.runInContext(html.slice(capAt, html.indexOf('\n', capAt)), ctx);
  grab(ctx, 'effVol');
  assert.equal(ctx.effVol(), 90);
  ctx.prefs.volCeil = 70; assert.equal(ctx.effVol(), 70);
  ctx.prefs.volume = 40; assert.equal(ctx.effVol(), 40);
  ctx.prefs.volCeil = 'x'; ctx.prefs.volume = 90; assert.equal(ctx.effVol(), 90);
  ctx.prefs.volCeil = 85; ctx.prefs.nightVol = 30; ctx.nightOn = () => true; assert.equal(ctx.effVol(), 30);
  // Night cap 30 also holds under the 70 ceiling, and night off leaves the ceiling in charge.
  ctx.prefs.volCeil = 70; assert.equal(ctx.effVol(), 30);
  ctx.nightOn = () => false; ctx.prefs.volume = 90; assert.equal(ctx.effVol(), 70);
}
// Start at: only from the very beginning of videos long enough.
{
  const ctx = vm.createContext({});
  grab(ctx, 'startAtTarget267');
  assert.equal(ctx.startAtTarget267(0, 600, 10), 10);
  assert.equal(ctx.startAtTarget267(1.9, 600, 30), 30);
  assert.equal(ctx.startAtTarget267(40, 600, 10), 0); // resumed
  assert.equal(ctx.startAtTarget267(0, 30, 10), 0); // too short
  assert.equal(ctx.startAtTarget267(0, 600, 7), 0); // invalid
}
// Brightness swipe: bounded 50-150, left third only when enabled.
{
  const ctx = vm.createContext({ prefs: { padBright: true } });
  grab(ctx, 'padBrightNext267'); grab(ctx, 'padBrightZone267');
  assert.equal(ctx.padBrightNext267(100, 1, 2), 110);
  assert.equal(ctx.padBrightNext267(148, 1, 10), 150);
  assert.equal(ctx.padBrightNext267(52, -1, 10), 50);
  assert.equal(ctx.padBrightNext267(NaN, -1, 1), 95);
  const pad = { getBoundingClientRect: () => ({ left: 10, width: 300 }) };
  assert.equal(ctx.padBrightZone267(50, pad), true);
  assert.equal(ctx.padBrightZone267(150, pad), false);
  ctx.prefs.padBright = false; assert.equal(ctx.padBrightZone267(50, pad), false);
}
// Preview mode: due only after the chosen seconds of real playing.
{
  const ctx = vm.createContext({});
  grab(ctx, 'previewDue267');
  assert.equal(ctx.previewDue267(30, 0, 29.9), false);
  assert.equal(ctx.previewDue267(30, 0, 30), true);
  assert.equal(ctx.previewDue267(60, 100, 150), false);
  assert.equal(ctx.previewDue267(60, 100, 160), true);
  assert.equal(ctx.previewDue267(45, 0, 500), false);
  assert.equal(ctx.previewDue267(30, null, 500), false);
}
console.log('round267 ok');
