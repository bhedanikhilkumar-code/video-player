# Stacks: two rounds in one landing

Written 2026-12-19 by w4, from the first two-round stack that landed and from the three gates that stopped the
fleet's first lane stack. Nothing here is aspirational: each shape below was run, and each abort message below was
seen on a real call.

## What a stack is

One landing that carries two rounds: one gate on the final tree, one pull request, one merge, and **one commit per
round** on the branch. You save a gate and a merge, not a proof - every round keeps its own commit, its own subject
and its own row in `rounds/NUMBERS.md`.

You name it with `--stack` and one `--round` file per round:

    python3 scripts/land.py --branch w4/stack-1-2 --lane w4 --base "$(git rev-parse origin/main)" \
      --stack --round /tmp/round1.json --round /tmp/round2.json --no-guards

Each `--round` file is a JSON object with `message_file`, `title_file`, `body_file`, `files`, and optionally
`prep`, `test`, `patch`, `delete`. The **last** round's `patch` is the module the gate reads.

## The two shapes that work

**1. Every round carries its own prep.** This works today. Each prep applies that round's change onto the tree the
previous round left, and the landing reads that round's bytes right after its prep. The tree is clean at the start
and each round produces its own content, so nothing depends on what is lying in the worktree.

**2. Built from the working tree, once the working-tree round lands.** A lane that has already made both edits in
the tree can stack them: no prep, `--no-prep`, and the rounds' own files are the stack's work rather than dirt. Until
that lands, a stack refuses a dirty tree - including one carrying the stack's own files - and the answer is to land
the two rounds one at a time.

## The message file opens with the round

The first line of the message file is the commit subject, and it is also where the landing reads the round number. Open it with the round: `Round <N> (w4): what it does`. A line that merely mentions another round - "the line printed when a merge returns... round 11277 made it carry..." - is read as that round and refused as a number its own message does not start with.

## The rules that refuse you, and why

**Rounds must touch different files, or every round must carry a prep.** Not tidiness: the disk holds the final
content of every file, so a first commit built from the disk would carry the second round's work - both commits
verified, both tests green, and the first one lying. The per-round byte snapshots exist to stop exactly that.

**A round that removes a line needs a WHOLEFILE declaration as well as BASEFILE.**

    BASEFILE_2  = "<path> <sha256 of base:path>"
    WHOLEFILE_2 = "<path> <sha256 of base:path> <sha256 of the new file>"

Without it the gate refuses with "a removed line is not authored by any patch script". A one-word wording fix is
the commonest case and the least expected, because it looks like nothing that needs a whole-file declaration.

**The module must declare `rounds/NUMBERS.md`.** The landing writes its own row there, so the ledger is always a
file the landing touches, even when no round edits it.

**Two new files still need a module.** No base hash is needed for a file that does not exist at the base, but a
landing refuses with "no patch module was given to this landing" if you name none.

**Round 2's prep must not reset the tree.** A stack's rounds are cumulative; a prep that runs `git reset --hard` or
`git checkout -- .` wipes the round before it.

**A prep may declare stack support by naming `scripts/prep-tree.sh` - and naming it without the file is itself a
refusal.** That helper reads `VP_STACK` and `VP_STACK_ROUND` and leaves the tree alone above round 1, so it is the
sanctioned way to write a prep that also works as round 1. The exemption is greppable on purpose: land.py matches the
name in the command and then refuses if the file is not in the tree, because the natural reading of an exemption is
that mentioning it is enough, and a prep that mentions it and still resets wipes the round below it.

**Each round's module is built against the HEAD its prep is handed.** Round n's prep runs after round n-1's commit,
so the base it prints and the hashes its module declares are that commit's - never a base typed in advance, and never
`origin/main` for a round after the first.

**The gate reads the union of every round's module, and `args.patch` stays the last round's.** One gate runs, on the
final tree, so the list that can account for that tree is the union of the rounds' modules (round 13280, after 8939
handed it the last module alone and a three-round stack was refused in seven seconds for files that module never
touched). `args.patch` is still the last round's, because that is the module the ledger's row is declared in.

**One call today.** A `--from-gate` finish rebuilds the rounds but has no per-round bytes, so a split finish of a
stack refuses on a shared file and is unproved on disjoint ones. Land a stack in one call until the split path is
proved end to end.

## The abort messages, and what each one wants

| The message | What to do |
| --- | --- |
| `--branch is required unless --resume names a pull request, --round names the rounds of a stack, ...` | Name `--branch` and `--base`. `--round` exempts the message files and the file list, not these. Older copies of the message promised otherwise; the round that allowed a working-tree stack also corrected the sentence. |
| `a landing must pass --prep <command> ... or --no-prep` | A stack whose rounds each carry a prep names neither; a stack built from the tree names `--no-prep`. |
| `a stack must start from the base and this tree is not clean: ...` | The tree carries the rounds' own files, or something else's. Until the working-tree shape lands, land the rounds one at a time. |
| `round 2 of this stack has a prep that resets the tree` | Take the reset out of the prep. Round 2's prep applies onto round 1's tree. |
| `round 1 and round 2 of this stack both name <path>, and <path> carries no prep` | Give both rounds a prep, or make the file lists disjoint. |
| `no patch module was given to this landing` | The last round names `"patch": ["scripts/patch-<N>.py"]`, and that file exists by the time the gate runs. |
| `the patch does not declare the base hash of rounds/NUMBERS.md, so a stale copy of it could land unnoticed` | Add the line the refusal prints - `BASEFILE_n = "rounds/NUMBERS.md <sha256 of base:rounds/NUMBERS.md>"` - and re-apply on a fresh fetch. The landing writes its own row there, so the ledger is always a touched file. land.py adds this itself on both paths: a single landing declares it before its gate, and a stack declares it in its last round's module, so a prep no longer has to carry the line. Until round 12861 the stack path did not, and a prep that declared it was working around that. |
| `the title says round <N> and the message file opens with round <M>` | The message file's first line is where the landing reads the round, so open it with the round. A sentence that only mentions another round later on that line is read as that round - write "an earlier round" instead, or start the line with the round. |
| `round 2 of the stack left <path> byte-identical to what round 1's snapshot held` | Round 2's prep changed nothing. It must apply its own change onto the tree round 1 left. |

## What to report when it lands

The merge sha and **both** round shas - `git rev-list --count <base>..<second parent>` is 2, and each commit carries
only its own round's files. Both rows in `rounds/NUMBERS.md`. Never the pull request number as if it were the proof:
a stack's commits are two, and a report that names one of them has lost the other.

## A stack must fit one call, and there is no split finish

Measured 2026-12-22 by the downloader lane, twice, on a pair of rounds that touched `scripts/land.py`: prep 3 s, gate 7 s, then
four guards that are never sampled away because they name a touched file (`round11104` the sampler test, `round8738`,
`round10776`, `round10277`) about 70 s, then the rounds' own tests 36 s, then the push and the merge 8 s - about 125 s of work
against land.py's 105 s `CALL_BUDGET` and the box's 120 s wall. Both attempts died after the guard sample and before the commit:
nothing on the remote, and the first attempt left `refs/locks/land` behind for the next caller to read and break.

A stack has no split finish. `--from-gate` rebuilds the rounds but has no per-round bytes, so a stack is one call by
construction, and a pair that does not fit is two single landings rather than a stack.

So the convention is proven up to the gate and not past it. On both attempts both helper preps applied cumulatively on one base,
each round kept its own row in `rounds/NUMBERS.md`, and the stacked tree passed the gate - and until a pair actually lands,
"the stack path works" means exactly that much. The pair to choose is one whose fixed guard set is empty: neither round names
`scripts/land.py` and neither touches a browser guard, so the sample costs nothing and the whole landing fits one call.

## Added 2026-12-25 by w14, from the first two-round stack this lane landed (14140 + 14141)

Two refusals the table above did not have, both hit and fixed on real calls:

- **`patch` in the `--round` JSON must be a list.** A plain string is iterated character by character, and the first
  `-` inside the path is read as a flag: `a --patch value may not start with "-" (got '-')`. Write
  `"patch": ["scripts/patch-<N>-w14.py"]`, one path in a list of one.
- **The patch modules have to live outside the repository.** A stack refuses an untracked file anywhere in the tree,
  and the modules are untracked: `a stack must start from the base and this tree is not clean: ??
  scripts/patch-<N>-w14.py`. Write them to /workspace/patch-<N>-w14.py and point the JSON at that absolute path. Clear
  probe files out of tests/ the same way - a single landing tolerates them, a stack does not.

Measured datapoint for the saving: two test-only rounds, one gate, one merge, 94 s against the 121 s floor land.py
prints for a single round of that shape.

## Added 2026-12-25 by w14, from the landings that followed the first stack

Four refusals from the day's later landings, each one a round that was correct and a module that was not:

- **A bundle round that replaces a line needs `DECLARATIONS_ONLY_n = "<path>"` in its module.** Bundles are declared
  by hash pair, never by a diff, so land.py compares the copy it carries against the base and reads a removed line as a
  silent revert of another lane: "declares <path> as a whole file, and the copy it carries drops a line no patch script
  accounts for". Appending that one declaration is what tells the landing the pair is the claim.
- **A retired bundle belongs in the round's `delete` list, not in its `files`.** land.py opens every path in `files`
  (`FileNotFoundError: app-1.<old>.js`) and the stack's cleanliness check counts a deletion it cannot attribute as dirt
  ("a stack must start from the base and this tree is not clean: D app-1.<old>.js"). Declare it in the module so the
  removal has its hash pair, list it under `delete`, and leave `files` alone.
- **Everything a round removes has to be removed before its module is written.** A version written into package.json or
  an index row raised in docs/lane-notes.md after mkpatch is an "unauthored removal", and the gate refuses it. Write the
  version, the row and the file's own total sentence first, then mkpatch.
- **`docs/lane-notes.md` carries its own total, and a stack cannot move it.** The sentence "the rows above sum to N
  sections" must equal the sum of the row numbers after the round's row is added, or the landing refuses: "a stack
  commits from precomputed blobs so this landing cannot move the sentence". Recompute it from the rows in the same round.

And two for a single round: a PR that goes dirty because main moved needs `--prep <command>`, and that command has to
print `base <sha>` and `files <paths>` lines or the landing refuses it; and never overwrite a round's message file with
its body afterwards - the commit subject is the message's first line, so the round lands with prose for a subject and the
number only survives on the merge and in the ledger.

## A bundle lane's module is built before the lock, and that is where rounds die (round 13707, w2)

Measured on 2026-12-25 over six attempts at one round: the gate passed every time the tree held still, and every abort came
from the module and the tree disagreeing about a bundle's name. A bundle's name is the sha1 of its content, so anything that
declares a bundle name is base-specific, and the module is handed to `land.py` before the lock is taken.

The refusals, in the order a lane meets them:

- `a landing must pass --prep <command> ... or --no-prep` - a round that touches `index.html` has to be re-appliable, and the
  prep is what re-applies it.
- `no patch module was given to this landing, so nothing declares a base hash and every file would be refused one by one` -
  the prep has to print a `patch <path>` line. Building the module inside the prep, on the base the prep is handed, is the
  only version that survives a moved base.
- `the manifest this landing would commit does not carry 1 file(s) the patch module ... declares: app-1.<sha1>.js` - the
  module was built on one base and the prep re-ran on another, so the declared bundle and the manifest's bundle are two
  names. The landing stops rather than commit a manifest that describes a file it is not carrying.
- `the patch module declares index.html as a whole file, and the copy it carries drops a line no patch script accounts for` -
  a whole-file copy claims nobody else changed the file. When another lane has moved the page's script tag since, the copy
  drops their line, and the landing refuses instead of reverting it. A stale module on a moved base looks exactly like this.

What a bundle lane has to do, from the same attempts:

- Edit the bundle in place, then run `node scripts/vp-relink.cjs app-<n>.<sha1-10>.js`. It renames the file to the hash of its
  new content, relinks `index.html`, records the bundle in `scripts/bundles.manifest` and prints the `WHOLEFILE_` lines the
  module needs. A hand-made rename plus a hand-written manifest is refused with "an app bundle's name does not match its
  content, or the page does not name it".
- Edit the bundle `index.html` names, not the first bundle that defines the function: a tree carrying a leftover bundle from
  an earlier attempt will otherwise be fixed in the wrong file, and the guard reads the page, so it goes red.
- Keep a bundle that already carries the fix when the module has been applied and the prep re-runs. Relinking anything else
  produces a name the module never declared.
- A prep's `delete <path>` line does not populate the commit's delete list; `--delete` comes from the base at land time
  (`git ls-tree --name-only "$BASE" | grep -E '^app-1\.'`).
- `git clean -fd` removes an untracked kit. Keep the prep, the module and the landing script outside the worktree.
- `--run-guard FILE` is a standalone mode: it runs one guard and exits 0. It is not a filter for a landing. `--guards-subset`
  is the flag that narrows the sample to the guards naming this round's files.
