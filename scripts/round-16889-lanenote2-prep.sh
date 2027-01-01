#!/bin/sh
# Round <N> (w16): the lane note carries what tonight taught about landing.
# Idempotent; reads VP_NUM for the round number. docs/ only.
set -e
cd "${VP_REPO:-$PWD}"
N="${VP_NUM:?set VP_NUM}"
[ -f "scripts/round-$N-lanenote2-prep.sh" ] || cp "$0" "scripts/round-$N-lanenote2-prep.sh"
BASE="${VP_TREE_BASE:-${VP_BASE:-origin/main}}"
if [ -n "$BASE" ] && git rev-parse --verify --quiet "$BASE^{commit}" >/dev/null 2>&1; then git reset --hard --quiet "$BASE"; fi
if [ -f scripts/keep-base-bundle.sh ]; then sh scripts/keep-base-bundle.sh "${VP_TREE_BASE:-origin/main}"; fi
python3 - <<'PY'
NOTE = 'docs/lane-notes/w16.md'
IDX = 'docs/lane-notes.md'
note = open(NOTE, encoding='utf-8').read()
if 'eW16lanenote2' in note:
    print('prep: the lane note already carries these lessons')
else:
    SECTION = '''

## What a landing on this fleet needs, six hours in

Six hours of landings on 31 December lost more windows to the box than to the code. What is left here is only what changed a
decision.

A landing can be split in two calls. `--gate-only --gate-report /tmp/gate-<N>.json` runs the gate and stops, and
`--from-gate <report> --prep "<prep>" --lane <lane>` commits, opens the pull request and merges from that report. The report
does not carry the lane, so the finish call must name it, or a claim that is really yours is refused as somebody else's. If a
pull request is already open, `--resume <pr> --lane <lane>` waits for its checks, merges and proves, and commits nothing.

Every test-only prep starts with `sh scripts/keep-base-bundle.sh "${VP_TREE_BASE:-origin/main}"`. It keeps the bundle names
the base's index.html names, drops every other app-1 file, and exits 1 when the base's own bundle is missing - which is what
stops "the tree carries 2 bundles" and "the tree has no bundle the page names" from aborting a landing that never touched a
bundle.

A prep prints its plan as plain lines - `base <sha>`, `files <paths>`, `patch <module>`, and `delete <path>` when a bundle is
replaced. A prep that prefixes them aborts the landing with "did not print the base and files lines". A prep that exits early
on its already-applied path has to print the same four lines anyway: the lander runs it a second time on its own copy, and a
prep that only says "nothing to do" aborts the reapply.

A guard that pins an exact sentence goes stale the moment another round improves the sentence, and then it fails inside every
landing whose guard stage names the file it guards. tests/round14893 pinned "Day removed from history." and the app now says
"Day removed from history - press Alt+Z to undo."; the repair was to hold the property - the note still says what it did, and
counts no kept row - rather than the words. Red on a clean clone of the base, green after, is the proof a repair needs.

Not every red guard is stale. tests/round14846 asks whether the retry writes the version on the tree it commits, and it was
red because land.py's retry path had lost the write again ("the commit was rebuilt as ... with 533.0.0, and it still carries
532.10.0"). That one belongs to land.py, not to a tests-only repair.

An English product name inside a Hindi or Gujarati sentence needs its own language. The install card's Hindi line carried six
Latin runs - "iPhone", "Safari", "Share", "Add to Home Screen", "Install app", "Add to Home screen" - every one inheriting
lang="hi", so a reader kept the Hindi voice for the words the card exists to teach. Wrapping each run in a span with lang="en"
is a small index.html overlay; an English page must be left alone. eW16lanenote2
'''
    open(NOTE, 'w', encoding='utf-8', newline='\n').write(note.rstrip('\n') + SECTION)
    idx = open(IDX, encoding='utf-8').read()
    import re
    row = re.search(r'^(\| \[w16\.md\]\(lane-notes/w16\.md\) \| )(\d+)( \|.*)$', idx, re.M)
    if not row:
        raise SystemExit('prep: the w16 row is not in the lane-notes index in the shape this prep expects')
    new_count = int(row.group(2)) + 1
    idx = idx[:row.start()] + row.group(1) + str(new_count) + row.group(3) + idx[row.end():]
    total = re.search(r'The rows above sum to (\d+) sections', idx)
    if not total:
        raise SystemExit('prep: the sum line is not in the lane-notes index')
    idx = idx[:total.start(1)] + str(int(total.group(1)) + 1) + idx[total.end(1):]
    open(IDX, 'w', encoding='utf-8', newline='\n').write(idx)
    print('prep: the lane note carries these lessons, and the index row counts %d' % new_count)
PY
BASE=$(git rev-parse HEAD)
python3 scripts/mkpatch.py "/tmp/module-$N-lanenote2.py" "$BASE" docs/lane-notes/w16.md docs/lane-notes.md "scripts/round-$N-lanenote2-prep.sh" >/dev/null
echo "base $BASE"
echo "files docs/lane-notes/w16.md docs/lane-notes.md scripts/round-$N-lanenote2-prep.sh"
echo "patch /tmp/module-$N-lanenote2.py"
