#!/usr/bin/env python3
"""Round 12785 (w3-storage): the last two sentences of the 12533/12600 debt are pinned.

Round 12600 named two of the eleven sentences "Extra copies removed:" and "Favourites removed:" as not pinnable: their
notes were built from the count at the call, so no toast line carried the sentence to pin, and they stayed on the list
of sites to read. Round 11616 gave each of them its own guard on the same line as the sentence - the count and the
sentence are built in the toast call now - so both are pinnable, and nothing in the tree noticed that the reason they
were left out had stopped being true.

This pins them. A claim can sit on more than one line (the panel says the same words into its own message), so only the
lines that carry a toast are asserted: the sentence must be on a toast, and every toast that says it must be guarded.

Idempotent: the block is added once and the check is on the block's own heading.
"""
import sys

TEST = 'tests/round7433-library-toast-ratchet.test.cjs'
BLOCK = '''
// Round 12785 (w3-storage): the last two sentences of the 12533 debt. Round 12600 named "Extra copies removed:" and
// "Favourites removed:" as not pinnable - their notes were built from the count at the call, so no toast line carried
// the sentence to pin - and left them on the list of sites to read. Round 11616 then gave each of them its own guard on
// the same line as the sentence, so both are pinnable and were pinned nowhere: the reason they were left out stopped
// being true and nothing said so. A claim can sit on more than one line (the panel writes the same words into its own
// message), so only the lines that carry a toast are asserted: the sentence has to be on a toast, and every toast that
// says it has to be guarded.
[
  "T('Extra copies removed:')",
  "T('Favourites removed:')",
].forEach(function (claim) {
  const toastLines = claimLines(claim).filter(function (line) { return TOK.test(line); });
  assert.ok(toastLines.length, 'round 12785: the claim is not on a toast line: ' + claim);
  toastLines.forEach(function (line) {
    // The panel's own message and the toast can sit on one line, and the panel's copy comes first - so the claim is
    // read from the first occurrence AFTER the toast opens, which is the one a person sees on screen.
    const at = line.indexOf(claim, line.search(TOK));
    assert.ok(at >= 0, 'round 12785: the claim is not inside the toast: ' + claim);
    assert.ok(guardAt(lines, lines.indexOf(line), at, line), 'round 12785: the claim lost its guard: ' + claim);
  });
});
console.log('round 12785 ok: the last two sentences of the debt are pinned, and every toast that says them is guarded');
'''

with open(TEST, encoding='utf-8') as fh:
    text = fh.read()
if 'Round 12785 (w3-storage)' in text:
    print('apply: the pins are already in %s' % TEST)
else:
    marker = "console.log('round 12600 ok: the six pinnable sentences the first batch left unpinned are named and still guarded');\n"
    if text.count(marker) != 1:
        sys.exit('apply: the 12600 block is not where this round expects it (%d)' % text.count(marker))
    with open(TEST, 'w', encoding='utf-8') as fh:
        fh.write(text.replace(marker, marker + BLOCK, 1))
    print('apply: pinned the two sentences 12600 left out, in %s' % TEST)
