// Round 11006 (worker 11): the clear-all Undo said "Channel speeds restored." over a channel it did not restore.
//
// The Undo restores only the channels missing at the moment it runs - a channel the person set again inside the toast
// window keeps their newer value - and then asked the store only whether the channel existed. A channel they had just
// re-set satisfied that question with their own value, so the Undo said "restored" while the store held something the
// Undo never wrote, and a refused write over such a channel said nothing at all. Round 10021 asked the question for a
// refused write; this asks it for the value.
//
// The reproduction needs all three steps: the clear lands, a new value is saved for the same channel inside the toast
// window, and the Undo's write is refused. A test that skips the middle step passes against the bug.
//
// Mutation check: put the check back to "the channel exists" and the first case goes red (the sentence is spoken again);
// make it always true and the refused-restore case goes red.
const assert = require('node:assert/strict');
const vm = require('node:vm');
const path = require('node:path');
const fs = require('node:fs');

const root = path.join(__dirname, '..');
// Round 11112 (w4): this file assembled the page by hand, which is what tests/page-source.cjs is for and what round 9351
// forbids - a hand-rolled inliner is a copy of the helper that stops matching it. Same page, one reader.
const pageSource = require('./page-source.cjs');
const html = pageSource();

function closeOf(src, from) {
  const open = src.indexOf('{', from);
  assert.ok(open > 0, 'expected a block');
  let depth = 0, q = null;
  for (let i = open; i < src.length; i++) {
    const c = src[i];
    if (q) { if (c === '\\') { i++; continue; } if (c === q) q = null; continue; }
    if (c === '/' && src[i + 1] === '/') { const nl = src.indexOf('\n', i); i = nl < 0 ? src.length : nl; continue; }
    if (c === '"' || c === "'" || c === '`') { q = c; continue; }
    if (c === '{') depth++;
    else if (c === '}') { depth--; if (depth === 0) return i + 1; }
  }
  assert.fail('unclosed block');
}
function handlerBody(marker) {
  const start = html.indexOf(marker);
  assert.ok(start > 0, 'expected to find ' + marker);
  return html.slice(html.indexOf('{', start), closeOf(html, start));
}

// A chip's clear-all, wired to a store whose save writes to whatever the "device" holds - the value vpMergeSave467
// returns when a write is refused.
function chip(cfg) {
  const said = [];
  const state = { device: {}, gate: [], warned: 0, undo: null, done: null };
  const ctx = vm.createContext({
    toast: function (m) { said.push(String(m)); },
    T: function (x) { return x; },
    window: {
      vpStorageWarning276: function () { state.warned++; },
      __vpUndoWriteRefused8851: function (v) { state.gate.push(v); }
    }
  });
  ctx[cfg.store] = {};
  ctx[cfg.find] = function (n) {
    n = (n || '').toLowerCase();
    const ks = Object.keys(ctx[cfg.store]);
    for (let i = 0; i < ks.length; i++) if (ks[i].toLowerCase() === n) return ks[i];
    return null;
  };
  ctx[cfg.save] = function () { ctx[cfg.store] = JSON.parse(JSON.stringify(state.device)); };
  ctx[cfg.render] = function () {};
  ctx[cfg.paint] = function () {};
  ctx.toastUndo = function (msg, undo, done) { said.push(String(msg)); state.undo = undo; state.done = done; };
  const run = function () { vm.runInContext('(function () ' + handlerBody(cfg.marker) + ')()', ctx); };
  return { ctx: ctx, said: said, state: state, cfg: cfg, run: run };
}

const SPEED = { name: 'speed', store: 'chSpeed', find: 'chSpeedFind', save: 'chSpeedSave', render: 'chSpeedRender', marker: 'chSpeedClearBtn.addEventListener("click", function ()', restored: 'Channel speed restored.', held: 1.25, newer: 1.5, paint: 'chSpeedClearPaint' };
const QUAL = { name: 'quality', store: 'chQual', find: 'chQualFind', save: 'chQualSave', render: 'chQualRender', marker: 'chQualClearBtn.addEventListener("click", function ()', restored: 'Channel quality restored.', held: 'hd720', newer: 'hd1080', paint: 'chQualClearPaint' };
const CHANNEL = 'Lofi Girl';

function one(cfg, device, held) {
  const c = chip(cfg);
  c.state.device = device;
  const row = {}; row[CHANNEL] = held;
  c.ctx[cfg.store] = JSON.parse(JSON.stringify(row));
  c.run();
  assert.ok(c.state.undo, cfg.name + ': the clear-all offered an Undo');
  return c;
}

// The real Undo button clears the refusal flag, runs the restore, and prints the done sentence only when nothing was
// refused (attachUndo9075). This runs the same three lines.
function runUndo(c) {
  c.state.gate = [];
  c.said.length = 0;
  c.state.warned = 0;
  c.state.undo();
  if (c.state.done && c.state.gate.indexOf(true) < 0) c.said.push(String(c.state.done));
}

for (const cfg of [SPEED, QUAL]) {
  // Step 1: the clear lands, so the device empties.
  const c = one(cfg, {}, cfg.held);
  assert.equal(Object.keys(c.ctx[cfg.store]).length, 0, cfg.name + ': the clear landed on the device');
  assert.ok(/forgotten/.test(c.said.join(' ')), cfg.name + ': the clear names the channel it forgot');

  // Step 2: inside the toast window the person saves a newer value for the same channel, and the device takes it.
  const newer = {}; newer[CHANNEL] = cfg.newer;
  c.state.device = newer;
  c.ctx[cfg.store] = JSON.parse(JSON.stringify(newer));

  // Step 3: the Undo, and its write is refused, so the device keeps the newer value.
  runUndo(c);
  const said1 = c.said.join(' | ');
  assert.ok(!/restored/i.test(said1), cfg.name + ': the Undo must not say restored over a channel it did not put back: ' + said1);
  assert.deepEqual(c.state.gate, [true], cfg.name + ': the sentence is gated off');
  assert.equal(c.state.warned, 0, cfg.name + ': no write was refused, so there is no warning to speak');
  assert.equal(c.ctx[cfg.store][CHANNEL], cfg.newer, cfg.name + ': the value the person set meanwhile stands');

  // A restore the store took: nothing set meanwhile, the write lands, the sentence is spoken.
  const ok = one(cfg, {}, cfg.held);
  ok.state.device = (function () { const r = {}; r[CHANNEL] = cfg.held; return r; })();
  runUndo(ok);
  assert.ok(ok.said.some(function (m) { return m.indexOf(cfg.restored) >= 0; }), cfg.name + ': a restore the store took still says restored: ' + ok.said.join(' | '));
  assert.deepEqual(ok.state.gate, [], cfg.name + ': and does not set the gate');

  // A restore whose write is refused: the channel stays gone, so the sentence is held back and the warning is spoken.
  const bad = one(cfg, {}, cfg.held);
  bad.state.device = {};
  runUndo(bad);
  assert.ok(!/restored/i.test(bad.said.join(' | ')), cfg.name + ': a refused restore says nothing restored: ' + bad.said.join(' | '));
  assert.deepEqual(bad.state.gate, [true], cfg.name + ': the gate is set for a refused restore');
  assert.equal(bad.state.warned, 1, cfg.name + ': and the storage warning is spoken once');
}

console.log('PASS the clear-all Undo says restored only for the channels it put back at the values it wrote');
