// Round 10093 (worker 11): the rating counter with one favourite speaks of one.
//
// The Rate backlog card's counter reads "3/5 of your favourites are rated". With a single favourite it reads "1/1 of your
// favourites are rated" - the plural row driven with one item, the same break rounds 9830 and 10026 fixed for the star
// buttons in the same card. The singular row is the app's own words in the other two languages already; English is the one
// that needs the second form.
//
// Mutation check: drop the singular pick and the first assertion goes red while the second stays green.
const assert = require('node:assert/strict');
const vm = require('node:vm');
const html = require('./page-source.cjs')();

const mark = '$("rbCount").textContent';
const at = html.indexOf(mark);
assert.ok(at > 0, 'the rating counter is where this test expects it');
const line = html.slice(at, html.indexOf(';', at) + 1);
assert.ok(/of your favourites are rated/.test(line), 'the slice is the rating counter');

function run(favN, favR) {
  const el = { textContent: null };
  const ctx = vm.createContext({
    $: (id) => (id === 'rbCount' ? el : null),
    favN: favN, favR: favR,
    T: (x) => x
  });
  vm.runInContext(line, ctx);
  return el.textContent;
}

// 1. One favourite: the counter speaks of one, not of favourites.
const one = run(1, 1);
assert.ok(!/favourites/.test(one), 'one favourite is not "favourites": ' + JSON.stringify(one));
assert.ok(/favourite\b/.test(one) && /1\/1/.test(one), 'and it still carries the count: ' + JSON.stringify(one));

// 2. More than one: the plural row is untouched.
const many = run(5, 3);
assert.equal(many, '3/5 of your favourites are rated', 'five favourites keep the plural row');

// 3. No favourites: the counter stays empty, as it always did.
assert.equal(run(0, 0), '', 'no favourites says nothing');

console.log('PASS the rating counter with one favourite speaks of one');
