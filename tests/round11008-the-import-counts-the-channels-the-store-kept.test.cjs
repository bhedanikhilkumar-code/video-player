// Round 11008 (worker 11): the import said "Channels restored: 3." over a channel store that took none.
//
// The import pushed the file's channels into vpChans, called vpChansSave() and ignored what it returned, then counted every
// row it had added. vpChansSave() warns and returns false when the device refuses the write, so the card showed channels the
// store did not hold and the summary said they were restored; at the next open they were gone. Round 10096 asks this of the
// channel removal and round 11007 of the four per-channel stores.
//
// Mutation check: drop the revert and the refused case goes red; count rows instead of asking the save and it goes red too.
const assert = require('node:assert/strict');
const vm = require('node:vm');

// The page as a browser assembles it - through the helper, never index.html alone.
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

const marker = 'if (Array.isArray(d.channels) && typeof vpChans !== "undefined") {';
const start = html.indexOf(marker);
assert.ok(start > 0, 'the import channel block is where this test expects it');
// The block holds a regex literal (the channel-link test), so its closing brace cannot be counted without a parser. It ends
// where the next store's block begins - the per-channel speeds, whose counter is the first line after it.
const end = html.indexOf('        var csn = 0;', start);
assert.ok(end > start, 'the import channel block ends where the per-channel stores begin');
const block = html.slice(start, end);

function runImport(saveOk) {
  const ctx = vm.createContext({
    vpChans: [],
    cn: 0,
    ccapN3324: 0,
    impStoreRefused14028: 0,
    CHAN_CAP: 30,
    d: { channels: [
      { n: 'Lofi Girl', u: 'https://www.youtube.com/@lofigirl' },
      { n: 'Jazz Cafe', u: '' },
      { n: 'Night Drive', u: '' }
    ] },
    chanFind: function (n) { n = String(n).toLowerCase(); for (let i = 0; i < ctx.vpChans.length; i++) if (ctx.vpChans[i].n.toLowerCase() === n) return i; return -1; },
    vpChansSave: function () { return saveOk; },
    chanRowRender: function () {},
    chanStarRender: function () {}
  });
  vm.runInContext('(function () {' + block + '})()', ctx);
  return ctx;
}

// The store took the write: all three are on the card and counted.
const took = runImport(true);
assert.equal(took.cn, 3, 'a write the store took counts three channels');
assert.equal(took.vpChans.length, 3, 'and the card holds them');

// The store refused it: nothing is counted and nothing is left on the card.
const refused = runImport(false);
assert.equal(refused.cn, 0, 'a refused write counts no restored channel: ' + refused.cn);
assert.equal(refused.vpChans.length, 0, 'and the imported rows come back off the card: ' + JSON.stringify(refused.vpChans));

// A file that carries nothing new counts nothing either way.
const none = vm.createContext({
  vpChans: [{ n: 'Lofi Girl', u: '' }], cn: 0, ccapN3324: 0, CHAN_CAP: 30,
  d: { channels: [{ n: 'Lofi Girl', u: '' }] },
  chanFind: function (n) { n = String(n).toLowerCase(); for (let i = 0; i < none.vpChans.length; i++) if (none.vpChans[i].n.toLowerCase() === n) return i; return -1; },
  vpChansSave: function () { return true; },
  chanRowRender: function () {}, chanStarRender: function () {}
});
vm.runInContext('(function () {' + block + '})()', none);
assert.equal(none.cn, 0, 'a channel already on the device is not counted as restored');

console.log('PASS the import counts the channels the store kept and takes back the ones it refused');
