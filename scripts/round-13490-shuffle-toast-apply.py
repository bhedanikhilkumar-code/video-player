#!/usr/bin/env python3
"""Round 13490 (w9): the shuffle announces in the toast, so the guard reads the sentence where the app says it.

round10003 asserts the shuffled-queue sentence on the card's own line (#plMsg) and the app puts it in a toast - the shuffle
calls toastUndo(T("Playing in shuffled order:") + ...), the same one-sentence-everywhere change that moved other announcements.
So the guard was red for a premise that moved, not for a defect: the refused press correctly said nothing about a shuffled
queue, and the working press said it in the toast the guard was already recording.

Both halves move to the toast: the refusal must not carry the sentence, and the working press must. The card line is left alone,
because what it says is no longer part of this promise.
"""
import sys

G = 'tests/round10003-shuffle-play-does-not-claim-a-queue-the-device-refused.browser.cjs'
s = open(G, encoding='utf-8').read()

OLD_REFUSED = """  assert.ok(!/Playing in shuffled order/.test(await msg()),
    'a refused shuffle is not announced as playing: ' + JSON.stringify(await msg()));"""
NEW_REFUSED = """  assert.ok(!/Playing in shuffled order/.test(toasts),
    'a refused shuffle is not announced as playing: ' + JSON.stringify(toasts));"""
if s.count(OLD_REFUSED) != 1:
    sys.exit('apply: the refused-shuffle assertion is not where this round expects it (%d)' % s.count(OLD_REFUSED))
s = s.replace(OLD_REFUSED, NEW_REFUSED, 1)

OLD_OK = """  assert.match(await msg(), /Playing in shuffled order: "Study" - 3 videos\./, 'with the store working the shuffle speaks: ' + JSON.stringify(await msg()));"""
NEW_OK = """  // Round 13490 (w9): the sentence lives in the toast now - the shuffle calls toastUndo with it - so that is where it is read.
  // The card's own line is not part of this promise any more, and asserting it there is what kept this guard red.
  const said = await p.evaluate(() => (window.__t10003 || []).join(' | '));
  assert.match(said, /Playing in shuffled order: "Study" - 3 videos\./, 'with the store working the shuffle speaks in the toast: ' + JSON.stringify(said));"""
if s.count(OLD_OK) != 1:
    sys.exit('apply: the working-shuffle assertion is not where this round expects it (%d)' % s.count(OLD_OK))
open(G, 'w', encoding='utf-8').write(s.replace(OLD_OK, NEW_OK, 1))
print('apply: both halves read the toast')
