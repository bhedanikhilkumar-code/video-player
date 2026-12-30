// Round 10120 (worker 11): the feed's "Next up from ..." toasts name the video the way every list names it.
//
// All four feed toasts build the video's name as title || id, while every list row, the info card and the history lines print
// customName480(id) || title || id. A video the person renamed is announced by the feed under a name they never gave it - the
// same break round 10099 fixed in the rate backlog, one surface over, in the same seam. The name is built the way the rest of
// the app builds it.
//
// Mutation check: put any of the four back on (X.title || X.id) and its assertion goes red.
const assert = require('node:assert/strict');
const vm = require('node:vm');
const html = require('./page-source.cjs')();

const prefixes = [
  'toast(T("Next up from the channel")',
  'toast(T("Next up from playlist")',
  'toast(T("Next up from Favourites")',
  'toast(T("Next up from Watch later")'
];

function statement(prefix) {
  const at = html.indexOf(prefix);
  assert.ok(at > 0, 'the toast is where this test expects it: ' + prefix);
  let i = at, depth = 0;
  for (; i < html.length; i++) {
    if (html[i] === '(') depth++;
    else if (html[i] === ')') { depth--; if (depth === 0) { i++; break; } }
  }
  return html.slice(at, i) + ';';
}

function say(code) {
  const said = [];
  const ctx = vm.createContext({
    TR_MSG: {},
    toast(m) { said.push(m); },
    T: (x) => x,
    customName480: (id) => (id === 'AAAAAAAAAAA' ? 'My own name' : ''),
    cf320: { id: 'AAAAAAAAAAA', title: 'raw title' },
    pv311: { id: 'AAAAAAAAAAA', title: 'raw title' },
    fv: { id: 'AAAAAAAAAAA', title: 'raw title' },
    it: { id: 'AAAAAAAAAAA', title: 'raw title' },
    pl311: { name: 'Mix' },
    chn7437: 'Lofi Girl',
    okLib7437_1: true, okLib7437_2: true, okLib7437_3: true,
    saveLib: () => true, renderLib() {}
  });
  vm.runInContext(code, ctx);
  return said.join(' | ');
}

for (const p of prefixes) {
  const out = say(statement(p));
  assert.ok(/My own name/.test(out), p + ' names the video the way the list does: ' + JSON.stringify(out));
  assert.ok(!/raw title/.test(out), p + ' does not use the raw title instead: ' + JSON.stringify(out));
}

console.log('PASS the feed toasts name the video the way every list names it');
