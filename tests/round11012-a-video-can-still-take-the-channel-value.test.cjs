// Round 11012 (worker 11): a video with its own speed or volume can still take the channel's later in the same video.
//
// Both chips marked the video as applied before they asked whether the video's own value wins. So a video that carried its
// own speed (or its own volume, with the per-video memory on) ended its chance of the channel's value at load: turning the
// per-video memory off during that video could never apply the channel's remembered level, while the chip went on showing it.
// Round 10022 fixed exactly this ordering on the quality chip ("ask about the saver before this video is marked as applied").
//
// Mutation check: put the mark back above the check and both cases go red.
const assert = require('node:assert/strict');
const vm = require('node:vm');

const html = require('./page-source.cjs')();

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
function decl(marker) {
  const at = html.indexOf(marker);
  assert.ok(at > 0, 'expected to find ' + marker);
  return html.slice(at, closeOf(html, at)).trim();
}

// --- channel speed
const speedSrc = decl('  function chSpeedApply(id) {');
function speed(opts) {
  const sends = [];
  const ctx = vm.createContext({
    curId: 'v1',
    chSpeedAppliedId: null,
    prefs: { speed: 1, pvVol: false },
    vmem: opts.vm,
    chSpeed: { 'Lofi Girl': 1.5 },
    chSpeedFind: function (n) { n = String(n).toLowerCase(); const ks = Object.keys(ctx.chSpeed); for (let i = 0; i < ks.length; i++) if (ks[i].toLowerCase() === n) return ks[i]; return null; },
    chSpeedCurName: function () { return 'Lofi Girl'; },
    chSpeedPrev: null,
    vpCapSpeed294: function (x) { return x; },
    savePrefs: function () {},
    send: function (what, args) { sends.push([what, args[0]]); },
    markActive: function () {},
    speedChips: [],
    window: {},
    toast: function () {},
    T: function (x) { return x; }
  });
  vm.runInContext(speedSrc, ctx);
  ctx.chSpeedApply('v1');
  return { ctx: ctx, sends: sends };
}

// The video has its own speed at load: nothing is applied, and the video is not marked as applied.
const withOwn = speed({ vm: { v1: { speed: 1.25 } } });
assert.equal(withOwn.sends.length, 0, 'a video with its own speed keeps it');
assert.equal(withOwn.ctx.chSpeedAppliedId, null, 'and the video is not marked as applied, so the channel can still apply');

// The video's own speed is gone (the person cleared it): the channel's speed applies on the next ask.
withOwn.ctx.vmem.v1 = {};
withOwn.ctx.chSpeedApply('v1');
assert.ok(withOwn.sends.some(function (s) { return s[0] === 'setPlaybackRate' && s[1] === 1.5; }), 'the channel speed applies later in the same video: ' + JSON.stringify(withOwn.sends));

// --- channel volume
const volSrc = decl('  function chVolApply(id) {');
function volume(opts) {
  const sends = [];
  const ctx = vm.createContext({
    curId: 'v1',
    chVolAppliedId: null,
    prefs: { volume: 80, pvVol: true },
    vmem: opts.vm,
    chVol: { 'Lofi Girl': 30 },
    chVolFind: function (n) { n = String(n).toLowerCase(); const ks = Object.keys(ctx.chVol); for (let i = 0; i < ks.length; i++) if (ks[i].toLowerCase() === n) return ks[i]; return null; },
    chVolCurName: function () { return 'Lofi Girl'; },
    chVolPrev: null,
    vol: { value: 80 },
    ready: true,
    iframe: {},
    muted: false,
    effVol: function () { return ctx.prefs.volume; },
    paintVolLabel: function () {},
    window: {},
    savePrefs: function () {},
    send: function (what, args) { sends.push([what, args[0]]); },
    toast: function () {},
    T: function (x) { return x; }
  });
  vm.runInContext(volSrc, ctx);
  ctx.chVolApply('v1');
  return { ctx: ctx, sends: sends };
}

const volOwn = volume({ vm: { v1: { vol: 55 } } });
assert.equal(volOwn.sends.length, 0, 'a video with its own volume keeps it');
assert.equal(volOwn.ctx.chVolAppliedId, null, 'and the video is not marked as applied');

volOwn.ctx.prefs.pvVol = false;
volOwn.ctx.chVolApply('v1');
assert.ok(volOwn.sends.some(function (s) { return s[0] === 'setVolume' && s[1] === 30; }), 'turning the per-video memory off lets the channel volume apply: ' + JSON.stringify(volOwn.sends));

console.log('PASS a video with its own speed or volume can still take the channel value later in the same video');
