#!/usr/bin/env python3
# 14192 (w11): a Clear that would remove nothing does not ask to remove nothing.
# Watch later's Clear and the history's Clear open a confirm that counts the list, and neither checks whether the list is
# empty - so on an empty list the dialog reads "Clear Watch later? 0 videos will be removed." The queue's Clear already
# answers "The queue is already empty." and the favourites' Clear says "No favourites yet."; these two get the same answer.
# The round number is read from this file's own name, so a placeholder can never leak into the text it writes.
# Prep rule (main): assert each target before changing it, and refuse if it is missing.
import glob, hashlib, os, subprocess, sys

NUM = os.path.basename(__file__).split('-')[1]
GUARD = 'tests/round' + NUM + '-zero-clear.test.cjs'

LATER_OLD = 'if (laterClearBtn) laterClearBtn.addEventListener("click", async function () { if (!await vpConfirm(T("Clear Watch later? {n} videos will be removed.")'
LATER_NEW = 'if (laterClearBtn) laterClearBtn.addEventListener("click", async function () { if (!lib.later.length) { toast(T("Watch later is already empty.")); return; } if (!await vpConfirm(T("Clear Watch later? {n} videos will be removed.")'
HIST_OLD = 'clearHistBtn.addEventListener("click", async function () { if (!await vpConfirm(lib.hist.length===1?'
HIST_NEW = 'clearHistBtn.addEventListener("click", async function () { if (!lib.hist.length) { toast(T("The history is already empty.")); return; } if (!await vpConfirm(lib.hist.length===1?'

ROW_ANCHOR = '   "The queue is already empty.": ['
NEW_ROWS = ('\n   "Watch later is already empty.": ["\u092c\u093e\u0926 \u092e\u0947\u0902 \u0926\u0947\u0916\u0947\u0902 \u092a\u0939\u0932\u0947 \u0938\u0947 \u0916\u093e\u0932\u0940 \u0939\u0948.", "\u0aaa\u0a9b\u0ac0 \u0a9c\u0ac1\u0a93 \u0aaa\u0ab9\u0ac7\u0ab2\u0ac7\u0aa5\u0ac0 \u0a96\u0abe\u0ab2\u0ac0 \u0a9b\u0ac7."],'
            '\n   "The history is already empty.": ["\u0907\u0924\u093f\u0939\u093e\u0938 \u092a\u0939\u0932\u0947 \u0938\u0947 \u0916\u093e\u0932\u0940 \u0939\u0948.", "\u0a87\u0aa4\u0abf\u0ab9\u0abe\u0ab8 \u0aaa\u0ab9\u0ac7\u0ab2\u0ac7\u0aa5\u0ac0 \u0a96\u0abe\u0ab2\u0ac0 \u0a9b\u0ac7."],')

GUARD_SRC = '''// Round %s (w11): a Clear that would remove nothing does not ask to remove nothing.
//
// Watch later's Clear and the history's Clear both open a confirm built from the list's length, and neither checks the
// list first. On an empty list the dialog reads "Clear Watch later? 0 videos will be removed." - a question about
// removing nothing, over a control that is still visible and still enabled. The queue's Clear answers "The queue is
// already empty." and the favourites' Clear says "No favourites yet.", so the two silent ones get the same answer.
//
// Mutation check: take either empty check out and the first two assertions go red.
const assert = require('node:assert/strict');
const html = require('./page-source.cjs')();

const LATER = 'if (!lib.later.length) { toast(T("Watch later is already empty.")); return; }';
const HIST = 'if (!lib.hist.length) { toast(T("The history is already empty.")); return; }';

function beforeConfirm(sentence, countPhrase) {
  const at = html.indexOf(sentence);
  assert.ok(at > 0, 'the confirm that counts ' + countPhrase + ' is where this test expects it');
  const head = html.lastIndexOf('addEventListener("click"', at);
  assert.ok(head > 0, 'and it still hangs off a click');
  return html.slice(head, at);
}

assert.ok(beforeConfirm('T("Clear Watch later? {n} videos will be removed.")', 'the watch-later list').indexOf(LATER) >= 0,
  'clearing an empty Watch later says it is already empty instead of asking');
assert.ok(beforeConfirm('lib.hist.length===1?T("Clear the history? 1 entry will be removed.")', 'the history').indexOf(HIST) >= 0,
  'clearing an empty history says it is already empty instead of asking');

const rows = [
  ['Watch later is already empty.', /[\\u0900-\\u097F]/, /[\\u0A80-\\u0AFF]/],
  ['The history is already empty.', /[\\u0900-\\u097F]/, /[\\u0A80-\\u0AFF]/]
];
for (const [key, hi, gu] of rows) {
  const at = html.indexOf('"' + key + '": [');
  assert.ok(at > 0, 'the answer has its own row: ' + key);
  const row = html.slice(at, html.indexOf(']', at));
  const quoted = row.match(/"([^"]*)"/g).slice(1).map((q) => q.slice(1, -1));
  assert.ok(quoted.length >= 2, 'with a Hindi and a Gujarati column: ' + key);
  assert.match(quoted[0], hi, 'the Hindi row is Hindi: ' + quoted[0]);
  assert.match(quoted[1], gu, 'the Gujarati row is Gujarati: ' + quoted[1]);
}

// the two other Clears keep the answers they already had
assert.ok(html.indexOf('T("The queue is already empty.")') > 0, 'the queue keeps its answer');
assert.ok(html.indexOf('No favourites yet.') > 0, 'and the favourites keep theirs');

console.log('PASS an empty Watch later and an empty history answer instead of asking to remove nothing');
''' % NUM


def main():
    open(GUARD, 'w', encoding='utf8').write(GUARD_SRC)
    print('apply: wrote ' + GUARD)

    html = open('index.html', encoding='utf8').read()
    bundles = [c for c in sorted(glob.glob('app-*.js')) if c in html]
    laterb = histb = rowb = None
    for name in bundles:
        b = open(name, encoding='utf8').read()
        if b.count(LATER_OLD) == 1:
            laterb = name
        if b.count(HIST_OLD) == 1:
            histb = name
        if b.count(ROW_ANCHOR) == 1:
            rowb = name
    print('apply: watch later in ' + str(laterb) + ', history in ' + str(histb) + ', the rows in ' + str(rowb))
    if not laterb or not histb or not rowb:
        print('apply: REFUSED - each target is not in exactly one bundle')
        return 3

    b = open(laterb, encoding='utf8').read()
    open(laterb, 'w', encoding='utf8').write(b.replace(LATER_OLD, LATER_NEW))
    c = open(histb, encoding='utf8').read()
    open(histb, 'w', encoding='utf8').write(c.replace(HIST_OLD, HIST_NEW))
    r = open(rowb, encoding='utf8').read()
    i = r.index(ROW_ANCHOR)
    j = r.index('],', i) + 2
    open(rowb, 'w', encoding='utf8').write(r[:j] + NEW_ROWS + r[j:])

    for path in sorted({laterb, histb, rowb}):
        data = open(path, 'rb').read()
        num = path.split('.')[0].split('-')[1]
        newname = 'app-' + num + '.' + hashlib.sha1(data).hexdigest()[:10] + '.js'
        if newname == path:
            continue
        os.rename(path, newname)
        html = open('index.html', encoding='utf8').read()
        if path not in html:
            print('apply: index.html does not name ' + path)
            return 5
        open('index.html', 'w', encoding='utf8').write(html.replace(path, newname))
        print('apply: relinked ' + path + ' -> ' + newname)
    for cmd in (['sh', 'scripts/check-bundles.sh', '--write'], ['sh', 'scripts/check-bundles.sh']):
        p = subprocess.run(cmd, capture_output=True, text=True)
        if p.returncode != 0:
            print('apply: ' + ' '.join(cmd) + ' failed: ' + (p.stdout + p.stderr).strip())
            return 6
    print('apply: an empty Watch later and an empty history now answer instead of asking')
    return 0


if __name__ == '__main__':
    sys.exit(main())
