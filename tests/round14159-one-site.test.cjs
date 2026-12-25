// ROUNDMARK (w11): a list of one site says "1 site", not "1 sites".
//
// The downloader's site count is the length of the list the server sends, and the line had one sentence for every number:
// "1 sites. Type to narrow the list." The app already keeps a separate sentence for the one case elsewhere ("This link holds
// one item."), so the count does the same here, with its Hindi and Gujarati rows in the same change.
//
// Mutation check: put the counted sentence back on the one case and the first assertion goes red.
const assert = require('node:assert/strict');
const vm = require('node:vm');
const html = require('./page-source.cjs')();

const line = 'sitesCount.textContent = (n === 1 ? T("1 site. Type to narrow the list.") : T("{n} sites. Type to narrow the list.").replace("{n}", String(n)));';
assert.ok(html.indexOf(line) >= 0, 'the site count picks its sentence from the count');

function shown(n) {
  const box = {};
  vm.runInContext(line, vm.createContext({ sitesCount: box, T: (x) => x, n: n }));
  return box.textContent;
}

assert.equal(shown(1), '1 site. Type to narrow the list.', 'a list of one reads as one site');
assert.equal(shown(2), '2 sites. Type to narrow the list.', 'a list of two keeps the counted sentence');
assert.equal(shown(40), '40 sites. Type to narrow the list.', 'and so does the real list');

const singular = '   "1 site. Type to narrow the list.": ["1 साइट. सूची छोटी करने के लिए टाइप करें.", "1 સાઇટ. યાદી નાની કરવા ટાઇપ કરો."],';
assert.ok(html.indexOf(singular) >= 0, 'the singular has its own Hindi and Gujarati rows');
assert.ok(html.indexOf('   "{n} sites. Type to narrow the list.": [') >= 0, 'and the counted row is still there for every other number');

console.log('PASS the site count says "1 site" for one and keeps the counted sentence for the rest');
