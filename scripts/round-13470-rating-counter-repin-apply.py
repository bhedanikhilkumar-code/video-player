#!/usr/bin/env python3
# Round 13470 (w11): re-pin 10093's rating counter to the readout the card draws now.
import sys

PATH = 'tests/round10093-the-rating-counter-with-one-favourite.test.cjs'
MARK = 'Round 13470 (w11)'

NEW = r'''// Round 10093 (worker 11): the rating counter with one favourite speaks of one.
//
// The Rate backlog card's counter read "3/5 of your favourites are rated". With a single favourite it read "1/1 of your
// favourites are rated" - the plural row driven with one item, the same break rounds 9830 and 10026 fixed for the star
// buttons in the same card. The singular row is the app's own words in the other two languages already; English is the one
// that needs the second form.
//
// Round 13470 (w11): this guard sliced the single assignment line and asserted the words "of your favourites are rated" in
// it. Round 13333 put the backlog sentence in front of the favourites figure on that same line, so the words moved into the
// two sentences above it and the guard went red on a page that still does everything it was written to protect. It reads the
// counter where the card builds it now - the backlog sentence, the favourites sentence and the assignment that joins them -
// and asserts each case the card actually draws: one favourite, five, none, a backlog beside the figure, and a backlog alone.
const assert = require('node:assert/strict');
const vm = require('node:vm');
const html = require('./page-source.cjs')();

const mark = '$("rbCount").textContent';
const atMark = html.indexOf(mark);
assert.ok(atMark > 0, 'the rating counter is where this test expects it');
const atBack = html.lastIndexOf('var rbBack', atMark);
assert.ok(atBack > 0 && atMark - atBack < 2000, 'the counter is built by the two sentences above it');
const line = html.slice(atBack, html.indexOf(';', atMark) + 1);
assert.ok(/of your favourite is rated/.test(line) && /of your favourites are rated/.test(line),
  'the slice is the rating counter: ' + line.slice(0, 140));

function run(todoN, favN, favR) {
  const el = { textContent: null };
  const ctx = vm.createContext({
    $: (id) => (id === 'rbCount' ? el : null),
    todo: new Array(todoN).fill({ id: 'x' }),
    favN: favN, favR: favR,
    T: (x) => x
  });
  vm.runInContext(line, ctx);
  return el.textContent;
}

// 1. One favourite, nothing waiting: the counter speaks of one, not of favourites.
const one = run(0, 1, 1);
assert.ok(!/favourites/.test(one), 'one favourite is not "favourites": ' + JSON.stringify(one));
assert.equal(one, '1/1 of your favourite is rated', 'and it still carries the count: ' + JSON.stringify(one));

// 2. More than one: the plural row is untouched.
assert.equal(run(0, 5, 3), '3/5 of your favourites are rated', 'five favourites keep the plural row');

// 3. No favourites and nothing waiting: the counter stays empty, as it always did.
assert.equal(run(0, 0, 0), '', 'no favourites says nothing');

// 4. The case round 13333 added: a backlog drawn beside the favourites figure, joined by the app's separator.
assert.equal(run(2, 5, 3), '2 videos have no rating yet \u00b7 3/5 of your favourites are rated',
  'a backlog and a figure are one sentence: ' + JSON.stringify(run(2, 5, 3)));

// 5. A backlog alone names its own pile, in the singular when it is one.
assert.equal(run(1, 0, 0), '1 video has no rating yet', 'one waiting video is not "videos"');
assert.equal(run(3, 0, 0), '3 videos have no rating yet', 'three waiting videos keep the plural');
assert.ok(!/\u00b7/.test(run(3, 0, 0)), 'and no separator is left dangling without a favourites figure');

console.log('PASS the rating counter speaks of one favourite, and of the backlog beside it');
'''


def main():
    s = open(PATH, encoding='utf8').read()
    if MARK in s:
        print('apply: already applied')
        return 0
    if 'of your favourites are rated' not in s:
        print('apply: this is not the guard this round re-pins')
        return 2
    open(PATH, 'w', encoding='utf8').write(NEW)
    print('apply: the rating counter guard reads the readout the card draws now')
    return 0


if __name__ == '__main__':
    sys.exit(main())
