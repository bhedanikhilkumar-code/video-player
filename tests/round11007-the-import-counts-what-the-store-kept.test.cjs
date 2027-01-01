// Round 11007 (worker 11): the import said "Channel speeds restored: 3." over a store that took none.
//
// The four per-channel stores (speeds, qualities, volumes, captions) counted the rows the import added to memory and
// reported that number as restored, without asking the store. Every one of them saves through vpMergeSave467, which puts
// the store back to what the device holds when the write is refused, so a refused import announced channels the device
// never took - round 8243's rule for the library lists ("a refused write leaves the list as it was, and the sentence must
// not count it gone") and round 10020's for the clear, one surface out.
//
// Mutation check: make chKeptCount11007 count every row it was handed and the refused case goes red; take the recount
// off one store and that store's shape assertion goes red.
const assert = require('node:assert/strict');
const vm = require('node:vm');
// The page as a browser assembles it - the helper every static guard here reads through, so this test never grows its own
// copy of the inlining regex and never reads index.html alone.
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
const declStart = html.indexOf('  function chKeptCount11007(');
assert.ok(declStart > 0, 'the import count asks the store: chKeptCount11007 is missing');
const helperSrc = html.slice(declStart, closeOf(html, declStart)).trim();

function finder(store) {
  return function (n) {
    n = (n || '').toLowerCase();
    const ks = Object.keys(store);
    for (let i = 0; i < ks.length; i++) if (ks[i].toLowerCase() === n) return ks[i];
    return null;
  };
}

// 1. What the count answers.
const ctx = vm.createContext({});
vm.runInContext(helperSrc, ctx);
const added = { 'Lofi Girl': 1.5, 'Jazz Cafe': 1.25, 'Night Drive': 0.75 };

const took = { 'Lofi Girl': 1.5, 'Jazz Cafe': 1.25, 'Night Drive': 0.75 };
assert.equal(ctx.chKeptCount11007(added, took, finder(took)), 3, 'a store that took all three counts three');

assert.equal(ctx.chKeptCount11007(added, {}, finder({})), 0, 'a refused write counts nothing');

const partial = { 'Lofi Girl': 1.5, 'Jazz Cafe': 1.0, 'Night Drive': 0.75 };
assert.equal(ctx.chKeptCount11007(added, partial, finder(partial)), 2, 'a channel the store holds at another value is not counted');

const caps = { 'Lofi Girl': true, 'Jazz Cafe': false };
assert.equal(ctx.chKeptCount11007({ 'Lofi Girl': true, 'Jazz Cafe': false }, caps, finder(caps)), 2, 'captions count as booleans');

// 2. All four stores recount from the store after their save - one family, four sites.
const sites = [
  ['speeds', 'csn = chKeptCount11007(added11007, chSpeed, chSpeedFind);'],
  ['qualities', 'cqn = chKeptCount11007(added11007, chQual, chQualFind);'],
  ['volumes', 'cvn = chKeptCount11007(added11007, chVol, chVolFind);'],
  ['captions', 'ccc = chKeptCount11007(added11007, chCc, chCcFind);']
];
for (const site of sites) {
  assert.ok(html.indexOf(site[1]) > 0, 'the import recounts channel ' + site[0] + ' from the store after the save');
}

console.log('PASS the import counts the channel stores the device kept, not the rows it added to memory');
