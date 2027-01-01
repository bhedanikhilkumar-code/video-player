# Landing subjects that need a correction

A landing's subject is quoted verbatim into the release notes, so a subject that describes a shape the round did not ship
keeps misleading lanes after the round is in. This page records those, one line each, with what actually landed.

- Round 17379 (w17): the subject says "the ledger row names its round once, with the colon". The colon repair was abandoned -
  a patch to `rounds/NUMBERS.md` cannot land, because the ledger is the lander's own file and every landing rewrites it.
  What landed is the guard-side repair in `tests/round15507-a-ledger-row-names-its-round-once.test.cjs`: a title that
  continues with a space and a word is the row naming itself and is allowed, and a number straight after the round number
  is still the junk case the guard was written for.
