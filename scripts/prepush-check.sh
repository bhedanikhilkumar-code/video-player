#!/bin/sh
# Round 9104 (worker 8): the pre-push gate followed index.html only, so a test-only round either skipped
# the removal-authorship check or ran it by hand. Seven lanes run test-only rounds; the gate should ask
# the same question of the files that actually changed.
#
# usage: scripts/prepush-check.sh --repo DIR [--base SHA | --base-file FILE] [--with-load] [PATCH...]
#
#   --repo DIR        work tree to check (default: the current directory)
#   --base SHA        the commit the patch was applied on; fails if origin/main is no longer that commit
#   --base-file FILE  the same, with the sha recorded in a file (one line)
#   --ref SHA|REF     compare the working tree against this commit instead of origin/main. For gating a tree prepared on a base
#                     main has since moved past: the comparison is then against the base the tree was built from, which is the
#                     only base whose files it actually has. A moved main is reported, not refused.
#   --with-load       also load the page in a browser (tests/round8513-inline-scripts-parse.browser.cjs) and prove the
#                     offline shell (tests/round9156-the-offline-shell-carries-the-app-script.browser.cjs): the worker
#                     installs against the document this repo serves, saves every app script the page names, and the
#                     app boots with the network down. Fails if either guard is missing, and fails if a guard exits 0
#                     without printing a PASS line: an explicit request for a page load never passes by skipping it or
#                     by running something that proved nothing.
#                     Off by default: that half launches a browser, and a landing should be fast and slot-free.
#   PATCH...          patch scripts; a removed line has to appear in one of them, verbatim. Omit them when
#                     the change removes nothing - the gate says it had none rather than asking for a dummy.
#
# exit: 0 ready to push, 1 the gate says no, 2 bad arguments.
#
# On the language-switch wait's ceiling (round 9621): every test that switches the app's language waits
# on waitForFunction, whose default is eight seconds. On a box running eight browsers that switch takes
# longer, and the wait then fails against an app that is switching correctly - the ceiling was measuring
# the box, not the app, and round778-csv-i18n and round778-csv-visual both read red for exactly that.
# Those waits pass {timeout:30000} now. Thirty seconds is a limit on the box, not a budget for the app:
# a language switch slower than that is its own question, and the test should fail loudly there rather
# than be handed a longer ceiling to hide in.
#
# Eight rules, and nothing else:
#   1. base      origin/main must still be the commit the patch was applied on. A patch applied to an
#                older tree and pushed against a newer main is how a lane silently reverts someone else.
#                A short sha of that commit is accepted, as long as it is at least 7 characters: comparing
#                a 12-character sha to a 40-character one as strings used to fail with "main moved" when
#                main had not moved, and that message sends a lane looking for a rebase it does not need.
#                The guarantee ends at the push: main can move again before the merge, and a merge whose
#                first parent is the newer main is fine as long as it contains the base this checked.
#   2. changed   the changed set is the working tree against origin/main, plus a branch ahead of it, plus
#                untracked files. An empty set fails: a gate that checks nothing passes everything. Paths
#                under node_modules are left out and counted, because a lane that points at a shared module
#                directory would otherwise list its symlink as a change on every round.
#   3. authored  every line the diff removes, in every changed file, must appear in a patch script. A
#                removed line shorter than 8 characters must appear as a whole line, because a
#                two-character line matches half the world as a substring. This covers test files as much
#                as index.html: editing an existing test removes lines, and those need a patch script that
#                carries them verbatim like any other. A changed file no patch script names is a different
#                complaint, and it is not about deletions: the worktree holds changes this patch did not
#                make, which is a stale tree. It is asked of every changed tracked file, so a file that only
#                GAINS a line is refused too - round NUMBER (w19), from the fake-landing harness, where
#                README.md with one line added went through this gate untouched.
#   4. parse     every inline script block in index.html has to parse, checked on the patched working tree.
#                A dropped brace stops the app's main block, and a browser test then hangs on boot with no
#                assertion - which reads as a slow box, not as a broken page. A diff cannot show this, so it
#                is checked here. scripts/prepush-parse.mjs does it with no browser and no dependencies, and
#                names the block and the line the parser stopped at. --with-load also runs the fuller guard,
#                tests/round8513-inline-scripts-parse.test.cjs, which loads the page for real; that half
#                launches a browser, so it is off by default and a landing stays fast and slot-free.
#
#   5. static    scripts/ci-static.test.cjs has to pass. It is the repository's own check on how tests
#                are named and what they are allowed to do - a test that requires the browser harness and
#                is named .test.cjs lands in the Node job and counts as a node test, which is how three of
#                them reached main in one morning and left the suite reading 123/124. The check existed
#                and worked; nothing in the lane's own flow ran it, and the lane that adds it is not the
#                only one that can forget. It costs about 4.5 seconds on a cold clone and about 1.5 on top
#                of the rest of this gate, it needs no browser and no dependencies, and it fails here
#                naming the file rather than in CI after the push. Set PREPUSH_SKIP_STATIC=1 to skip it
#                for a single run when a lane is mid-edit and knows why.
#
#   6. cards     a card that owns a status line must not answer its own refusals in a toast that fades.
#                The rule was written down in rounds 8203 and 9759 and still did not propagate: four cards
#                built after it answered in toasts anyway, and each one had to be found by hand. A rule
#                that has to be remembered is a rule that will be forgotten, so this is the check instead
#                of the memory. scripts/check-card-toasts.cjs reads each mkCard call, takes the status ids
#                from its markup argument and the enclosing function of the call, and names every toast in
#                that function by file, line and sentence - so the next person does not have to grep to
#                find it. toastUndo is exempt, because an Undo chip has to live where a person can reach
#                it. A card that genuinely cannot answer in its line carries a marker comment with its
#                reason, and is counted as exempt rather than clean. It prints how many cards it checked,
#                how many it skipped and how many offenders it found. No browser, no dependencies.
#
#   7. identity  the commit this landing makes has to carry the repository owner's address. Worker 2 landed a
#                commit with a mistyped author and both the gate and the landing passed it; it was caught by reading
#                the log and amended. "Every commit signed and Verified as the right identity" was enforced by
#                someone's eyes, which is not enforcement. The address a commit will record is readable before the
#                commit exists (git var honours GIT_AUTHOR_EMAIL, GIT_COMMITTER_EMAIL and the config), so the gate
#                reads it and refuses with both values named, and it reads any commit already ahead of the base too.
#                GitHub's own merge commits are the one exemption, because that identity is not the lane's to choose.
#
#   8. relinked  an app bundle's name carries the first ten hex of the sha1 of its own content, and index.html names
#                it. The worker serves app-*.js cache-first under the name in the URL, so a bundle edited without a
#                rename keeps its old name and a returning visitor keeps the older bytes the name was cached with:
#                the fix ships and never reaches them. Worker 14 relinked its own landing and nothing stopped the next
#                lane from undoing it, so scripts/check-bundles.sh reads every bundle in the tree and every name the
#                page points at, and refuses a stale name, a page line that was not updated, a name with no file
#                behind it, and a bundle the page never loads. No browser, no dependencies.
#
# It prints the changed set file by file with its added and removed counts, and says plainly when
# index.html is not in that set. A round that claims an app fix while changing only a test file shows up
# there as the contradiction it is, in the same breath as the OK.
#
# It needs git and a shell: no browser, no network beyond the local repository, no fixed paths.
set -u
REPO=$(pwd)
BASE=""
BASEFILE=""
COMMIT=""
NPATCH=0
WITH_LOAD=0
TMPD=$(mktemp -d 2>/dev/null || mktemp -d -t prepush-check)
trap 'rm -rf "$TMPD"' EXIT HUP INT TERM
: > "$TMPD/patches"

say() { echo "prepush-check: $*"; }
no() { echo "prepush-check: $*" >&2; exit 1; }
# Round 9157: an exit status is not proof. A step that exits 0 without printing a PASS line has proved nothing the gate
# can name - an empty stub does exactly that, and the gate used to answer "OK - the offline shell: " with nothing after
# the colon. A step states its own proof, or the gate says it did not.
proven() { grep -q '^PASS' "$1" 2>/dev/null; }
# Round 11146, from main through w15's six lost attempts and w19's two: a bundle round's gate is about 34 s of work on an
# idle box and four to five times that on a contended one, so a call killed at the 120 s wall used to pay for the static
# checks again to get back to where it was. With --phase-log the expensive phases record themselves as they finish, keyed by
# a hash of the tree they ran against, and a later run skips the ones already proved FOR THIS TREE. A log that could be
# handed another tree's results would be worse than no log, so the hash is part of every line.
PHASE_LOG=""
TREE_HASH=""
phase_hash() {
  # Round 14817 (lane queue): the hash was the working tree's diff and status alone, which is the same value for every
  # CLEAN tree - two different commits would share a hash and a cached "static ok" from one would answer for the other.
  # The commit is part of the key now, so a tree is only ever compared with itself.
  TREE_HASH=$( (git -C "$REPO" rev-parse HEAD 2>/dev/null; git -C "$REPO" diff HEAD 2>/dev/null; git -C "$REPO" status --porcelain 2>/dev/null) | sha256sum | cut -d' ' -f1)
}
phase_done() { [ -n "$PHASE_LOG" ] && [ -n "$TREE_HASH" ] && grep -qxF "phase $1 ok $TREE_HASH" "$PHASE_LOG"; }
phase_mark() { if [ -n "$PHASE_LOG" ] && [ -n "$TREE_HASH" ]; then printf 'phase %s ok %s\n' "$1" "$TREE_HASH" >> "$PHASE_LOG"; fi; }

badarg() { echo "prepush-check: $*" >&2; echo "usage: scripts/prepush-check.sh --repo DIR [--base SHA | --base-file FILE] [--with-load] [PATCH...]" >&2; exit 2; }

# One definition of "a change this gate cares about". A lane keeps its modules in node_modules, either a real
# install or a symlink to a shared directory, and no commit carries it. Every list this gate compares against a
# commit drops those paths, through this function, so the rules cannot disagree about what a change is: rule 1b
# compared a raw list to a commit and refused every lane that had run its browser tests in place, while rule 2
# filtered them out and said so.
drop_node_modules() {
  awk -F/ '{ keep = 1; for (i = 1; i <= NF; i++) if ($i == "node_modules") keep = 0; if (keep) print }'
}

while [ $# -gt 0 ]; do
  case "$1" in
    --repo) [ $# -ge 2 ] || badarg "--repo needs a directory"; REPO=$2; shift 2 ;;
    --base) [ $# -ge 2 ] || badarg "--base needs a sha"; BASE=$2; shift 2 ;;
    --base-file) [ $# -ge 2 ] || badarg "--base-file needs a path"; BASEFILE=$2; shift 2 ;;
    --ref) [ $# -ge 2 ] || badarg "--ref needs a sha or a ref"; REF=$2; REFGIVEN=1; shift 2 ;;
    --with-load) WITH_LOAD=1; shift ;;
    --phase-log) PHASE_LOG=$2; shift 2 ;;
    --phase-log=*) PHASE_LOG=${1#--phase-log=}; shift ;;
    -h|--help) sed -n '2,30p' "$0"; exit 0 ;;
    --commit) shift; COMMIT=$(printf '%s' "${1:-}" | tr -d '[:space:]'); shift ;;
    --) shift; while [ $# -gt 0 ]; do printf '%s\n' "$1" >> "$TMPD/patches"; NPATCH=$((NPATCH+1)); shift; done ;;
    -*) badarg "unknown option $1" ;;
    *) printf '%s\n' "$1" >> "$TMPD/patches"; NPATCH=$((NPATCH+1)); shift ;;
  esac
done

while IFS= read -r p; do
  [ -s "$p" ] || no "patch script missing or empty: $p"
done < "$TMPD/patches"
[ -d "$REPO" ] || no "no such directory: $REPO"
cd "$REPO" || no "cannot enter $REPO"
git rev-parse --git-dir >/dev/null 2>&1 || no "not a git work tree: $REPO"
git rev-parse --verify -q origin/main >/dev/null 2>&1 || no "no origin/main in $REPO - fetch it first"
CUR=$(git rev-parse origin/main)
HEAD=$(git rev-parse HEAD)
# Round 14817 (lane queue): the hash the phase log keys on is computed here, before the checks that can be skipped, so a
# repeated run of the same tree can answer from the log instead of paying for the static suite again.
if [ -n "$PHASE_LOG" ]; then phase_hash; fi
# Round 8580: the ref the working tree is compared to. origin/main unless the caller names the base the tree was built from.
REF=${REF:-origin/main}
REFGIVEN=${REFGIVEN:-}
REFSHA=$(git rev-parse --verify -q "$REF^{commit}" 2>/dev/null) || no "the --ref given ($REF) is not a commit in $REPO"
REFLABEL=$REF

if [ -n "$BASEFILE" ]; then
  [ -s "$BASEFILE" ] || no "base file missing or empty: $BASEFILE"
  BASE=$(tr -d '[:space:]' < "$BASEFILE")
fi
if [ -n "$BASE" ]; then
  REC=$(printf '%s' "$BASE" | tr -d '[:space:]' | tr 'A-F' 'a-f')
  if [ ${#REC} -lt 7 ]; then
    no "the base given is '$REC' - give at least 7 characters of the sha, or the whole one"
  fi
  if [ -n "$REFGIVEN" ]; then
    # Round 8580, from main through w2's diagnosis. The gate compares the working tree to a ref, and the ref was always
    # origin/main. A lane that prepared its tree for 45 s and lost the race was then told its tree removed another lane's
    # bundle - a removal it never authored, because the comparison was against a main its tree never had. With --ref the
    # comparison is against the base the tree was built from, and a moved main is reported as the fact it is.
    [ "$(git rev-parse --verify -q "$REF^{commit}" 2>/dev/null)" = "$REC" ] || no "the --ref given ($REF) is not the base the patch was applied on ($REC)"
    case "$CUR" in
      "$REC"*) say "ok base: patched on $REC, and origin/main $CUR is that commit" ;;
      *) say "ok base: gating against $REF ($REC), the base this tree was built from; origin/main is now $CUR" ;;
    esac
  else
    case "$CUR" in
      "$REC"*) say "ok base: patched on $REC, and origin/main $CUR is that commit" ;;
      *) no "main moved since the patch was applied: patched on $REC, origin/main is $CUR - reset and re-apply" ;;
    esac
  fi
fi

# 1b. the tree has to be the commit. The gate inspects the working tree, so a file the run depends on that was never
# committed makes it approve a commit that does not contain that file - round 549 widened an allowlist test, said so in
# the commit body, and the file was not in the commit while the gate passed. With --commit SHA the gate reads that
# commit's own file list and refuses any file the tree changed that the commit does not carry.
if [ -n "$COMMIT" ]; then
  if ! git rev-parse --verify -q "$COMMIT^{commit}" >/dev/null 2>&1; then
    no "the --commit sha '$COMMIT' is not a commit in this repository"
  fi
  # Round 14369: a rename has two sides, and the commit listing has to keep both.
  # git collapses a rename into one path in `git show --name-only`, so the side the commit removed is missing from
  # the list and the worktree's deletion of it reads as a change the commit does not carry. Every round that retires
  # a bundle renames one, so both listings are asked for both sides.
  git show --no-renames --name-only --format= "$COMMIT" | sed '/^$/d' | sort -u > "$TMPD/incommit"
  { git diff --no-renames --name-only HEAD; git ls-files --others --exclude-standard; } | sed '/^$/d' | sort -u | drop_node_modules > "$TMPD/uncommitted"
  MISSING=$(comm -23 "$TMPD/uncommitted" "$TMPD/incommit")
  if [ -n "$MISSING" ]; then
    echo "prepush-check: the worktree has changes the commit $COMMIT does not contain:" >&2
    printf '%s\n' "$MISSING" | sed 's/^/  /' | head -10 >&2
    no "NO - commit every file this run depends on; the gate would otherwise approve a tree the commit does not contain"
  fi
  say "ok commit: every changed file is in $COMMIT"
fi
if [ -z "$COMMIT" ]; then
  say "WARNING: no --commit given - this run is not tied to a commit, so a file the commit does not carry can pass here"
fi

# 7. identity  the commit this landing makes has to carry the repository owner's address. Worker 2 landed a commit with a
# mistyped author (bvedanikhilkumar-code) and both this gate and the landing passed it; it was caught by reading the log
# and amended. The address a commit will record is readable before that commit exists - git var honours
# GIT_AUTHOR_EMAIL, GIT_COMMITTER_EMAIL and the config - so the gate reads it, refuses when it is not the expected one,
# and names both values. Commits already ahead of the base are read as well, so one made before this ran cannot slip
# past. GitHub's own merge commits carry noreply@github.com as their committer and are the one exemption: that identity
# is not the lane's to choose. A lane that genuinely needs another address sets VP_EXPECT_EMAIL, and the gate says so.
EXPECT_EMAIL=${VP_EXPECT_EMAIL:-226649017+bhedanikhilkumar-code@users.noreply.github.com}
identity() {
  what=$1
  ident=$2
  case "$ident" in
    "") no "identity: $what is empty, so this landing would commit as nobody. This repository commits as <$EXPECT_EMAIL>." ;;
    *"<$EXPECT_EMAIL>"*) return 0 ;;
    *) no "identity: $what is '$ident' and this repository commits as <$EXPECT_EMAIL>. Fix the address before landing (git config user.email, or GIT_AUTHOR_EMAIL / GIT_COMMITTER_EMAIL for one run); a commit under the wrong address is not the owner's." ;;
  esac
}
identity "the author a commit would record (git var GIT_AUTHOR_IDENT)" "$(git -C "$REPO" var GIT_AUTHOR_IDENT 2>/dev/null || true)"
identity "the committer a commit would record (git var GIT_COMMITTER_IDENT)" "$(git -C "$REPO" var GIT_COMMITTER_IDENT 2>/dev/null || true)"
if [ -n "$BASE" ]; then
  for c in $(git -C "$REPO" rev-list "$BASE"..HEAD 2>/dev/null); do
    # Round 9792 (w2): %ae and %ce are bare addresses, while identity() accepts only the "<address>" shape git var
    # produces - so every commit ahead of the base failed rule 7, the gate refused every landing in every lane, and the
    # rule looked fine because the two git var checks above pass. The name and brackets make both shapes the same.
    identity "the author of $c" "$(git -C "$REPO" log -1 --format='%an <%ae>' "$c")"
    CE=$(git -C "$REPO" log -1 --format='%cn <%ce>' "$c")
    case "$CE" in *"<noreply@github.com>"*) ;; *) identity "the committer of $c" "$CE" ;; esac
  done
fi
say "OK - identity: this landing commits as <$EXPECT_EMAIL>"

{
  git diff --name-only "$REFSHA"
  if [ "$HEAD" != "$REFSHA" ]; then git diff --name-only "$REFSHA"...HEAD; fi
  git ls-files --others --exclude-standard
} | sed '/^$/d' | sort -u > "$TMPD/changed.all"
drop_node_modules < "$TMPD/changed.all" > "$TMPD/changed"
ALLN=$(wc -l < "$TMPD/changed.all" | tr -d ' ')
KEEPN=$(wc -l < "$TMPD/changed" | tr -d ' ')
if [ "$ALLN" -ne "$KEEPN" ]; then
  say "ignored $((ALLN - KEEPN)) path(s) under node_modules"
fi
[ -s "$TMPD/changed" ] || no "nothing changed against $REFLABEL in the working tree or this branch"
# 8. relinked  every app bundle is named by the hash of its own content and pointed at by index.html. The worker serves
# app-*.js cache-first under the name in the URL, so an edit without a rename keeps the old name and a returning visitor
# keeps the older bytes: the fix ships and never reaches them. The check itself is scripts/check-bundles.sh, and it has
# its own test (tests/round8471w4-bundle-names.test.cjs), because a rule whose only proof is a hand run is the shape that
# shipped blind three times today.
BUNDLES=scripts/check-bundles.sh
if [ -f "$BUNDLES" ]; then
  # Round 8473 (worker 4): the check reads the tree as the commit will leave it, not as the working tree is now. A commit
  # that deletes an orphan bundle still has that file on disk until the deletion is committed, so the worktree form of
  # this rule refused the very commit that fixed the problem - worker 3 had to delete the file by hand and land the
  # deletion afterwards. With --commit the check runs against that commit's own tree, taken as a detached worktree of it.
  BUNDLE_DIR=.
  BUNDLE_WHERE=""
  if [ -n "$COMMIT" ]; then
    if git worktree add --detach "$TMPD/tree" "$COMMIT" >/dev/null 2>&1; then
      BUNDLE_DIR="$TMPD/tree"
      BUNDLE_WHERE=" (in the tree of $COMMIT, not the working tree)"
    fi
  fi
  if sh "$BUNDLES" "$BUNDLE_DIR" > "$TMPD/bundles.log" 2>&1; then
    say "OK - $(grep -m1 '^check-bundles: ' "$TMPD/bundles.log" | sed 's/^check-bundles: //')$BUNDLE_WHERE"
  else
    echo "prepush-check: an app bundle's name does not match its content, or the page does not name it:" >&2
    sed -n '1,20p' "$TMPD/bundles.log" | sed 's/^/  /' >&2
    if [ "$BUNDLE_DIR" != "." ]; then git worktree remove --force "$BUNDLE_DIR" >/dev/null 2>&1; fi
    no "NO - run node scripts/vp-relink.cjs on the bundle you edited, then commit the renamed file, the deletion of the old one and the index.html line together"
  fi
  if [ "$BUNDLE_DIR" != "." ]; then git worktree remove --force "$BUNDLE_DIR" >/dev/null 2>&1; fi
else
  no "NO - scripts/check-bundles.sh is not in this repo, so nothing ties an app bundle's name to its bytes"
fi

# 2b. the boot path. index.html defines everything the page runs at start-up, and any script it loads by src does the
# same. A parse check cannot say the page runs: a comment that swallowed a function definition still parses, the page
# throws during boot, and every browser test then hangs for its full ceiling instead of failing. So a change to any of
# these files requires the page load, and the gate refuses without it. There is deliberately no switch to turn this off:
# a flag a lane has to remember is a flag that gets forgotten.
if [ "$WITH_LOAD" -eq 0 ]; then
  { echo index.html
    [ -f index.html ] && grep -o '<script[^>]*src="[^"]*"' index.html | sed 's/.*src="//; s/"$//; s|^\./||; s|^/||'
  } | sort -u > "$TMPD/bootfiles"
  BOOTHIT=$(grep -Fxf "$TMPD/bootfiles" "$TMPD/changed" | head -3 | tr '\n' ' ')
  if [ -n "$BOOTHIT" ]; then
    echo "prepush-check: changed on the boot path: $BOOTHIT" >&2
    no "NO - index.html is on the boot path (it defines what the page runs at start-up), and a change to it needs the page load: run again with --with-load, in your browser slot"
  fi
fi
if [ "$HEAD" != "$CUR" ]; then
  say "note: the worktree is at $HEAD and $REFLABEL is $REFSHA - the changed set is the difference, not this lane's commits alone"
fi
say "files changed against $REFLABEL:"
while IFS= read -r f; do
  if git cat-file -e "$REFSHA:$f" 2>/dev/null; then
    ns=$(git diff --numstat "$REFSHA" -- "$f" | head -1)
    if [ -z "$ns" ]; then ns=$(git diff --numstat "$REFSHA"...HEAD -- "$f" 2>/dev/null | head -1); fi
    say "  $f  +$(printf '%s' "$ns" | cut -f1) -$(printf '%s' "$ns" | cut -f2)"
  else
    say "  $f  new file (untracked), $(wc -l < "$f" | tr -d ' ') lines"
  fi
done < "$TMPD/changed"
if ! grep -qx "index.html" "$TMPD/changed"; then
  say "note: index.html is not in the changed set - a round that claims an app fix should show it here"
fi

: > "$TMPD/authored.txt"
while IFS= read -r p; do cat "$p" >> "$TMPD/authored.txt"; done < "$TMPD/patches"
if [ "$NPATCH" -eq 0 ]; then
  say "no patch scripts given - nothing can be authored, so only a change that removes nothing can pass"
fi

: > "$TMPD/byhash.txt"
# Round 9353: a whole-file move cannot be authorised line by line - a mechanical rewrite of a 13 MB page removes
# 400,000 lines, and a patch would have to carry every one of them. A patch may therefore declare, per file and
# explicitly, the sha256 of the file it started from and the sha256 of the file it produced:
#     WHOLEFILE_0 = "index.html <base sha256> <result sha256>"
# Both are checked - the base against the commit the patch was applied on, the result against the working tree - and
# only when both hold is the line check for that file replaced. A wrong base hash or an edited result falls back to
# the line check and fails there, so this is a stronger claim than the line audit, not a weaker one.
if [ -s "$TMPD/patches" ]; then
  while IFS= read -r p; do
    python3 - "$p" >> "$TMPD/byhash.txt" 2>/dev/null <<'PYH' || true
import ast, sys
try: tree = ast.parse(open(sys.argv[1], encoding='utf-8').read())
except Exception: sys.exit(0)
for node in tree.body:
    if isinstance(node, ast.Assign):
        for t in node.targets:
            if isinstance(t, ast.Name) and t.id.startswith('WHOLEFILE_') and isinstance(node.value, ast.Constant) and isinstance(node.value.value, str):
                print(node.value.value.strip())
PYH
  done < "$TMPD/patches"
fi

: > "$TMPD/foreign.txt"
# Round NUMBER (w19), from the fake-landing harness: rule 3 only ever asked about the lines a diff REMOVED, so a changed
# file the patch never mentions passed as long as it only gained lines. The harness proved it - README.md with one line
# added went through this gate and on to the push - and that is the same stale tree rule 3 is about: the worktree holds a
# change this patch did not make. The question is the changed set, so it is asked of every changed tracked file, whether
# its lines went in or came out. A file the patch names, or declares a hash pair for, is authored; nothing else is. An
# untracked file is left out: a commit is built from the files a round declares, so a stray one cannot reach main.
# Round 14901 (queue), to w13's lander: the lander writes package.json itself when it allocates a version, and rule 3 then
# refuses that file as a change the patch did not make - so a round could not land its own version bump. PREPUSH_LANDER_WRITES
# names the files the lander wrote. One of them counts as authored only when its whole diff against the base is the version
# line and nothing else: a lander-write that carried another line would be a hole big enough to hide any change, so it is
# refused by name, with the lines printed.
lander_wrote() {
  [ -n "${PREPUSH_LANDER_WRITES:-}" ] || return 1
  case ",${PREPUSH_LANDER_WRITES}," in
    *",$1,"*) return 0 ;;
    *",${1#./},"*) return 0 ;;
  esac
  return 1
}
lander_only_version() {
  lines=$(git diff --unified=0 "$REFSHA" -- "$1" 2>/dev/null | grep -E '^[+-]' | grep -vE '^(\+\+\+|---)')
  [ -n "$lines" ] || return 1
  if printf '%s\n' "$lines" | grep -qvE '^[+-][[:space:]]*"version":[[:space:]]*"[^"]*",?[[:space:]]*$'; then return 1; fi
  return 0
}
names_file() {
  grep -qF -- "$1" "$TMPD/authored.txt" && return 0
  case "$1" in
    ./*) grep -qF -- "${1#./}" "$TMPD/authored.txt" && return 0 ;;
  esac
  grep -qF -- "$(basename "$1")" "$TMPD/authored.txt"
}
bad=0
delbad=0
checked=0
fileswith=0
while IFS= read -r f; do
  if ! git cat-file -e "$REFSHA:$f" 2>/dev/null; then
    continue
  fi
  if lander_wrote "$f"; then
    if lander_only_version "$f"; then
      say "OK - $f is the lander's own write: its diff against $REFLABEL is the version line and nothing else"
      checked=$((checked+1))
      continue
    fi
    echo "  $f is declared a lander write, but its diff is more than the version line:" >&2
    git diff --unified=0 "$REFSHA" -- "$f" 2>/dev/null | grep -E '^[+-]' | grep -vE '^(\+\+\+|---)' | sed 's/^/    /' >&2
    bad=1
    continue
  fi
  # a file the patch declared a hash pair for: both hashes have to hold, or it is checked line by line as before
  if [ -s "$TMPD/byhash.txt" ]; then
    want=$(awk -v f="$f" '$1==f {print $2" "$3; exit}' "$TMPD/byhash.txt")
    # the same declaration with or without a leading ./ - a lane writes the path the way its diff printed it
    if [ -z "$want" ]; then want=$(awk -v f="$f" '$1=="./"f {print $2" "$3; exit}' "$TMPD/byhash.txt"); fi
    if [ -n "$want" ]; then
      wantbase=$(printf '%s' "$want" | awk '{print $1}')
      wantwork=$(printf '%s' "$want" | awk '{print $2}')
      gotbase=$(git cat-file blob "$REFSHA:$f" 2>/dev/null | sha256sum | awk '{print $1}')
      gotwork=$(sha256sum "$f" 2>/dev/null | awk '{print $1}')
      # A file the patch removes entirely: the base hash must hold and the file must really be gone from the tree.
      # Round 9369 (worker 3): a 2 MB file was deleted with its hash pair verified and the landing was still refused,
      # because the line check then ran over that file's hunks too - GitHub's compare diff for a large deletion shows a
      # partial hunk, so one line of it read as a removal no patch carried. A deletion authorised by its hash pair is
      # authorised wholesale, and the pair is decided here, before any line of the file is looked at.
      if [ "$wantwork" = "absent" ]; then
        # Round (w27), from main and w12: the question "is this file gone" belongs to the tree the landing produces. The test was `[ ! -e "$f" ]` - the working tree - but a landing commits through --delete and
        # builds that commit remotely, so the local tree keeps the file the prep removed. The path then arrives from
        # `git diff "$REFSHA"...HEAD` (the commit side) while the file is still on disk, the absent branch is skipped, and
        # the commit's own deletion is audited line by line - "unauthored removal" for every line of a file the module
        # declared absent, with no word about the declaration. With --commit the commit decides; without it the worktree
        # does, exactly as before. The mirror is refused rather than passed: a pair that says absent while the landing
        # still carries the file is the orphan round 13155 left on main.
        if [ -n "$COMMIT" ]; then
          if git cat-file -e "$COMMIT:$f" 2>/dev/null; then GONEWHERE="commit carries it"; else GONEWHERE=""; fi
        else
          if [ -e "$f" ]; then GONEWHERE="the working tree still has it"; else GONEWHERE=""; fi
        fi
        if [ -n "$GONEWHERE" ]; then
          echo "  the deletion of $f is not authorised: the patch declares it absent, but $GONEWHERE - a declaration is not a deletion, so the landing would keep the file" >&2
          delbad=$((delbad+1))
          continue
        fi
        if [ "$gotbase" = "$wantbase" ]; then
          if [ -n "$COMMIT" ]; then
            say "OK - $f is authorised by hash for its removal: wholesale, not line by line - it started at ${gotbase%"${gotbase#????????}"} and the commit $COMMIT does not carry it (this worktree still has the file: a landing deletes it through --delete)"
          else
            say "OK - $f is authorised by hash for its removal: wholesale, not line by line - it started at ${gotbase%"${gotbase#????????}"} and the patch removes it"
          fi
          checked=$((checked+1))
          continue
        fi
        echo "  the deletion of $f is not authorised: the patch declares it started at ${wantbase%"${wantbase#????????}"} and $REFLABEL has it at ${gotbase%"${gotbase#????????}"}" >&2
        delbad=$((delbad+1))
        continue
      fi
      if [ "$gotbase" = "$wantbase" ] && [ "$gotwork" = "$wantwork" ]; then
        say "OK - $f is authorised by hash, not by line: it started at ${gotbase%"${gotbase#????????}"} and the patch reproduces it as ${gotwork%"${gotwork#????????}"}"
        checked=$((checked+1))
        continue
      fi
    fi
  fi
  if ! names_file "$f"; then
    # no patch names this file, so no line of it - added or removed - is this landing's to change
    echo "$f" >> "$TMPD/foreign.txt"
    continue
  fi
  {
    git diff "$REFSHA" -- "$f"
    if [ "$HEAD" != "$REFSHA" ]; then git diff "$REFSHA"...HEAD -- "$f"; fi
  } | awk '/^--- (a\/|\/dev\/null)/ { next } /^-/ { print substr($0, 2) }' | sort -u > "$TMPD/removed.txt"
  : > "$TMPD/unauth.txt"
  while IFS= read -r line; do
    [ -z "$line" ] && continue
    checked=$((checked+1))
    # The pattern goes to a file, not to grep's argument list: a 4000-character minified line overflows argv and the
    # check that would have authored it never runs.
    printf '%s\n' "$line" > "$TMPD/needle.txt"
    if [ ${#line} -lt 8 ]; then
      grep -qxF -f "$TMPD/needle.txt" "$TMPD/authored.txt" || echo "  unauthored removal in $f: $line" >> "$TMPD/unauth.txt"
    else
      grep -qF -f "$TMPD/needle.txt" "$TMPD/authored.txt" || echo "  unauthored removal in $f: $line" >> "$TMPD/unauth.txt"
    fi
  done < "$TMPD/removed.txt"
  if [ -s "$TMPD/unauth.txt" ]; then
    if [ "$NPATCH" -eq 0 ]; then
      # no patch scripts at all: the complaint is the missing script, said once at the end
      cat "$TMPD/unauth.txt" >&2
      bad=1
    elif grep -qF -- "$(basename "$f")" "$TMPD/authored.txt"; then
      # the patch names this file, so the complaint is about the line it failed to carry
      cat "$TMPD/unauth.txt" >&2
      bad=1
    else
      # the patch never mentions this file: the tree, not the patch, is the problem
      echo "$f" >> "$TMPD/foreign.txt"
    fi
  fi
  if [ -s "$TMPD/removed.txt" ]; then fileswith=$((fileswith+1)); fi
done < "$TMPD/changed"

if [ -s "$TMPD/foreign.txt" ]; then
  echo "prepush-check: your worktree has changes this patch did not make:" >&2
  sed 's/^/  /' "$TMPD/foreign.txt" >&2
  no "NO - re-base on the current main, re-apply the patch, and run again; those files are not part of this patch"
fi
say "removed lines checked: $checked in $fileswith file(s) - every changed file counts, test files included"

# 4. parse: every inline block in the patched index.html, with no browser and no dependencies. The fuller
# guard, which loads the page for real, runs only with --with-load, because a landing should not launch a
# browser: that is contention no lane planned for and it can skew the timing of any run read next to it.
PARSE_ONLY=scripts/prepush-parse.mjs
if [ -f "$PARSE_ONLY" ]; then
  if node "$PARSE_ONLY" > "$TMPD/parse.log" 2>&1; then
    say "OK - $(grep -m1 'PASS all' "$TMPD/parse.log" || echo 'every inline script block in index.html parses')"
  else
    echo "prepush-check: index.html does not parse:" >&2
    sed -n '1,20p' "$TMPD/parse.log" | sed 's/^/  /' >&2
    no "NO - index.html does not parse ($PARSE_ONLY)"
  fi
else
  say "no $PARSE_ONLY in this repo - the parse check is skipped"
fi
# 5. static: the repository's own static checks, which is where a test's name is compared with what the test
# needs. No browser, no dependencies, no network - it reads the tree. The output is filtered to the failing test
# names and the head of the first failure, because that is where the offending file is named: the check's own
# assertion prints the list of files that are named for the wrong job.
STATIC_SUITE=scripts/ci-static.test.cjs
# Round 14860 (lane queue): the package build inside the static suite is 3.2 s of acorn strip, and a round that changed
# no shipped file ships byte for byte the artifact main already builds. One rule decides that, and the suite says it skipped
# the test rather than passing it. CI never sees this variable and still builds on every push.
SHIPPED_PATH='^(index\.html|sw\.js|manifest\.webmanifest|package\.json|package-lock\.json|app-[0-9]+\.[0-9a-f]{10}\.js|lang-[a-z]{2}\.[0-9a-f]+\.js|favicon\.svg|icon-[0-9]+\.png|apple-touch-icon\.png|assets/)'
if grep -qE "$SHIPPED_PATH" "$TMPD/changed"; then
  : # a shipped file moved: the package is built and proved as before
else
  PREPUSH_NO_SHIPPED=1
  export PREPUSH_NO_SHIPPED
  say "no shipped file changed, so the package build is skipped: the artifact is the one main ships"
fi
if [ "${PREPUSH_SKIP_STATIC:-}" = "1" ]; then
  say "static checks skipped by PREPUSH_SKIP_STATIC=1 - CI will still run them"
elif [ -f "$STATIC_SUITE" ]; then
  if phase_done static; then
    say "OK - the static checks pass: already proved for this tree in $PHASE_LOG (phase static)"
  elif node --test "$STATIC_SUITE" > "$TMPD/static.log" 2>&1; then
    say "OK - the static checks pass: $(grep -m1 '^# pass ' "$TMPD/static.log" | tr -s ' ' | sed 's/^# pass //') of them ($STATIC_SUITE)"
    phase_mark static
  else
    echo "prepush-check: the static checks failed ($STATIC_SUITE):" >&2
    grep -E '^not ok ' "$TMPD/static.log" | sed 's/^/  /' >&2
    grep -E '^# (pass|fail) ' "$TMPD/static.log" | tr -s ' ' | sed 's/^/  /' >&2
    # The file the lane has to fix is inside the failure's diff, quoted: print those names on their own line so the
    # answer is in the gate's output and not something a lane has to read a TAP block to find.
    echo "  the failure names these files:" >&2
    grep -oE "'[^']*\.cjs'" "$TMPD/static.log" | tr -d "'" | grep -v '^scripts/' | sort -u | head -10 | sed 's/^/    /' >&2
    echo "  first failure, in full:" >&2
    awk '/^not ok /{f=1} f' "$TMPD/static.log" | sed -n '1,14p' | sed 's/^/  /' >&2
    # Round 9171: the static check builds the package, the build strips comments, and the strip needs acorn. A lane that
    # has never run npm install in its worktree sees a failure that reads like a code bug, so the gate says the command.
    if grep -q 'the stripper needs the acorn parser' "$TMPD/static.log"; then
      echo "  this worktree has no devDependencies: run 'npm install' here - acorn parses the strip, playwright runs the --with-load guards" >&2
    fi
    no "NO - the static checks failed; fix the file named above, or the rule $STATIC_SUITE states about it"
  fi
else
  say "no $STATIC_SUITE in this repo - the static check is skipped"
fi
# 7. syntax: every test file in the tree has to parse. On 2026-12-15 a patch module carried a whole test file inside
# a Python string, one text.split('\n') had its escape turned into a real newline, and the corrupted file went to main -
# the gate parsed index.html and never looked at the test file being changed, so the suite read red for a reason nobody
# could see in the diff. This compiles each file without running it, so it costs about half a second.
TEST_SYNTAX=scripts/check-test-syntax.cjs
if [ -f "$TEST_SYNTAX" ]; then
  if node "$TEST_SYNTAX" --changed-file "$TMPD/changed" > "$TMPD/syntax.log" 2>&1; then
    say "OK - $(grep -m1 '^check-test-syntax: ' "$TMPD/syntax.log" | sed 's/^check-test-syntax: //')"
  else
    echo "prepush-check: a test file does not parse, so the suite would read red for a reason the diff does not show:" >&2
    grep -E '^  tests/' "$TMPD/syntax.log" | sed 's/^/  /' >&2
    no "NO - a test file does not parse; the file and its error are named above"
  fi
fi
RAW_SAMPLES=scripts/check-raw-key-samples.cjs
# Round NUMBER (worker 4), from main and w14: w14 added a raw store key (vp-pics-prepared.v1) and the backup round trip guard went
# red on main, hours later, when another lane happened to run it - the gate never ran that guard. A round that adds a store owes
# the sample its own validator accepts, in the same commit, and this is the gate-shaped check: no browser, just the page's map.
if [ -f "$RAW_SAMPLES" ]; then
  if node "$RAW_SAMPLES" . > "$TMPD/rawsamples.log" 2>&1; then
    say "OK - $(grep -m1 '^check-raw-key-samples: ' "$TMPD/rawsamples.log" | sed 's/^check-raw-key-samples: //')"
  else
    echo "prepush-check: a raw store has no sample value its own validator accepts, so the backup round trip guard would go red on main:" >&2
    grep -E '^index\.html:' "$TMPD/rawsamples.log" | sed 's/^/  /' >&2
    grep -m1 '^check-raw-key-samples: ' "$TMPD/rawsamples.log" | sed 's/^/  /' >&2
    no "NO - every raw store owes a sample its validator accepts; the store is named above"
  fi
else
  say "no $RAW_SAMPLES in this repo - the raw-store sample check is skipped"
fi
VP_IDENT=scripts/check-vp-identifiers.cjs
# Round 12427 (worker 4), from main and w19: 12414 renamed fourteen call sites to a name nothing defines, and every one of those
# undos threw a ReferenceError in a user's hands. The round that renamed them ran no check that a vp* name it calls exists, and the
# guard that would have caught it only ran when another lane happened to run that test. w19 wrote the check; this runs it at the
# gate, so a rename that leaves a call to a function nobody defined is refused before it lands.
if [ -f "$VP_IDENT" ]; then
  if node "$VP_IDENT" . > "$TMPD/vpident.log" 2>&1; then
    say "OK - $(grep -m1 '^OK: ' "$TMPD/vpident.log" | sed 's/^OK: //')"
  else
    echo "prepush-check: a vp* name is called and never defined, so every call to it throws a ReferenceError:" >&2
    grep -m1 '^NO: ' "$TMPD/vpident.log" | sed 's/^/  /' >&2
    no "NO - every vp* name the bundle calls has a definition; the name is above"
  fi
else
  say "no $VP_IDENT in this repo - the vp* identifier check is skipped"
fi
CARD_TOASTS=scripts/check-card-toasts.cjs
if [ -f "$CARD_TOASTS" ]; then
  if phase_done cards; then
    say "OK - the card-toast check: already proved for this tree in $PHASE_LOG (phase cards)"
  elif node "$CARD_TOASTS" > "$TMPD/cards.log" 2>&1; then
    say "OK - $(grep -m1 '^check-card-toasts: ' "$TMPD/cards.log" | sed 's/^check-card-toasts: //')"
    phase_mark cards
  else
    echo "prepush-check: a card that owns a status line answers in a toast that fades:" >&2
    grep -E '^index\.html:' "$TMPD/cards.log" | sed 's/^/  /' >&2
    grep -m1 '^check-card-toasts: ' "$TMPD/cards.log" | sed 's/^/  /' >&2
    if ! grep -qE '^index\.html:' "$TMPD/cards.log"; then
      echo "  the check did not name a card, so it did not run: read its output below" >&2
      sed -n '1,10p' "$TMPD/cards.log" | sed 's/^/  /' >&2
    fi
    no "NO - a card that owns a status line answers in a toast; each line above names the file, the line and the sentence"
  fi
else
  say "no $CARD_TOASTS in this repo - the card-toast check is skipped"
fi
if [ "$WITH_LOAD" -eq 1 ]; then
  phase_hash
  if phase_done load; then
    say "OK - the page also loads: already proved for this tree in $PHASE_LOG (phase load)"
  else
  # The guard is named .browser.cjs in this repository and was named .test.cjs when the gate was written. Both are
  # looked for, the repository's own name first.
  LOAD_TEST=""
  for cand in tests/round8513-inline-scripts-parse.browser.cjs tests/round8513-inline-scripts-parse.test.cjs; do
    if [ -f "$cand" ]; then LOAD_TEST=$cand; break; fi
  done
  if [ -n "$LOAD_TEST" ]; then
    if [ -z "${NODE_PATH:-}" ]; then
      for cand in "$PWD/node_modules" "$HOME/node_modules"; do
        if [ -d "$cand/playwright" ]; then
          NODE_PATH=$cand
          export NODE_PATH
          say "node modules for the page-load guard: $cand"
          break
        fi
      done
    fi
    if node "$LOAD_TEST" > "$TMPD/load.log" 2>&1; then
      if proven "$TMPD/load.log"; then
        say "OK - the page also loads: $(grep -m1 '^PASS' "$TMPD/load.log")"
      else
        echo "prepush-check: the page-load guard exited 0 but printed no PASS line, so it proved nothing:" >&2
        sed -n '1,20p' "$TMPD/load.log" | sed 's/^/  /' >&2
        no "NO - the page-load guard printed no proven line ($LOAD_TEST)"
      fi
    else
      if grep -q "MODULE_NOT_FOUND" "$TMPD/load.log"; then
        no "NO - the page-load guard could not run: node could not load a module it needs (set NODE_PATH to this lane's node_modules)"
      fi
      echo "prepush-check: the page did not load cleanly:" >&2
      sed -n '1,20p' "$TMPD/load.log" | sed 's/^/  /' >&2
      no "NO - the page does not load ($LOAD_TEST)"
    fi
  else
    no "NO - --with-load was asked for and the page-load guard (tests/round8513-inline-scripts-parse.browser.cjs) is not in this repo, so the page was not loaded"
  fi
  # Round 9156: the offline shell is the one path nothing else on a starved-CI night touches. The guard above proves
  # the page opens; this proves the service worker can save it and boot it with the network down, against the
  # document this repo really serves. A gate that skips the offline path entirely is how a regression lived an
  # afternoon: the worker stopped installing, and every test that stubbed the page stayed green.
  phase_mark load
  fi
  if phase_done shell; then
    say "OK - the offline shell: already proved for this tree in $PHASE_LOG (phase shell)"
  else
  SHELL_TEST="tests/round9156-the-offline-shell-carries-the-app-script.browser.cjs"
  if [ -f "$SHELL_TEST" ]; then
    if node "$SHELL_TEST" > "$TMPD/shell.log" 2>&1; then
      if proven "$TMPD/shell.log"; then
        say "OK - the offline shell: $(grep -m1 '^PASS' "$TMPD/shell.log")"
      else
        echo "prepush-check: the offline shell guard exited 0 but printed no PASS line, so it proved nothing:" >&2
        sed -n '1,20p' "$TMPD/shell.log" | sed 's/^/  /' >&2
        no "NO - the offline shell guard printed no proven line ($SHELL_TEST)"
      fi
    else
      echo "prepush-check: the offline shell did not install or did not boot offline:" >&2
      sed -n '1,20p' "$TMPD/shell.log" | sed 's/^/  /' >&2
      no "NO - the service worker does not save and boot the app offline ($SHELL_TEST)"
    fi
  else
    no "NO - --with-load was asked for and the offline shell guard ($SHELL_TEST) is not in this repo, so the offline path was not checked"
  fi
  phase_mark shell
  fi
fi

if [ "$delbad" -ne 0 ]; then
  no "NO - a deleted file's removal is not authorised by its hash pair: declare WHOLEFILE_<n> = \"<path> <base sha256> absent\" with the hash origin/main has for it, or carry every removed line"
fi
if [ "$bad" -ne 0 ]; then
  if [ "$NPATCH" -eq 0 ]; then
    no "NO - $checked removed line(s) to author and no patch script given"
  fi
  no "NO - a removed line is not authored by any patch script"
fi
say "OK - every removed line is one a patch script authors"
exit 0
