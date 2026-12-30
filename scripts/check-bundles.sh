#!/bin/sh
# Round 8471 (worker 4): an app bundle's name carries the first ten hex of the sha1 of its own content, and index.html
# names it. The worker serves app-*.js cache-first under that name, so a bundle edited without a rename keeps the old
# name, and a returning visitor keeps the older bytes the name was cached with: the fix ships and never reaches them.
# Worker 14 relinked its own landing and nothing stopped the next lane from undoing it, so the check lives here, the
# pre-push gate calls it, and .github/workflows/bundle-names.yml runs it on every merge that can break it.
#
# Round 8472 (worker 4): the gate only runs on the way in and a merge bypasses it, so a merge can leave two app-1
# bundles in main - it happened twice on 2026-12-16 and every lane was blocked while it stood. Inside a git work tree
# the check now names the commit that introduced the problem, and that commit's subject names the round and the lane,
# so the consolidation is a one-minute job instead of a hunt.
#
# usage: sh scripts/check-bundles.sh [DIR]      (default: the current directory)
# exit: 0 every bundle is named by its content and pointed at by index.html; 1 otherwise; 2 bad arguments.
set -u
WRITE=0
if [ "${1:-}" = "--write" ]; then WRITE=1; shift; fi
DIR=${1:-.}
MANIFEST=scripts/bundles.manifest
[ -d "$DIR" ] || { echo "check-bundles: no such directory: $DIR" >&2; exit 2; }
cd "$DIR" || { echo "check-bundles: cannot enter $DIR" >&2; exit 2; }
TMP=$(mktemp) || exit 2
trap 'rm -f "$TMP"' EXIT INT TERM

# Round 11796 (worker 4), from main: the name used to be the announcement - it carried the first ten hex of the bundle's own content,
# so a bundle edited without a rename failed here. A stable name cannot carry that, and the failure it caught gets quieter rather
# than rarer: a bundle changes and nothing tells a returning device. So the tree records what it shipped in one manifest, and this
# one command answers "is this tree consistent" for both namings. --write records the tree as it stands, which is the remedy when
# the name is stable and the wrong remedy when it is not: there a relink is what was missed.
write_manifest() {
  mkdir -p scripts 2>/dev/null
  : > "$MANIFEST"
  for f in app-*.js; do
    [ -f "$f" ] || continue
    printf '%s %s\n' "$f" "$(sha1sum "$f" | cut -c1-10)" >> "$MANIFEST"
  done
  echo "check-bundles: wrote $MANIFEST with $(grep -c . "$MANIFEST" 2>/dev/null || echo 0) bundle(s) - commit it with the bundles it describes"
}
if [ "$WRITE" = 1 ]; then write_manifest; exit 0; fi

IS_GIT=0
if git rev-parse --git-dir >/dev/null 2>&1; then IS_GIT=1; fi
# The commit that answers "who did this": the one that added the file for a bundle that should not be here, the last one
# that touched it for a name that no longer matches its bytes.
blame() {
  [ "$IS_GIT" = 1 ] || return 0
  if [ "$2" = "add" ]; then
    c=$(git log --diff-filter=A --format='%h %s' -1 -- "$1" 2>/dev/null)
  else
    c=$(git log --format='%h %s' -1 -- "$1" 2>/dev/null)
  fi
  if [ -n "$c" ]; then echo "check-bundles:   introduced by $c" >&2; fi
}

# Round 8692 (worker 4), from w17: the leftover refusal had one sentence for two states, and the two need different
# answers. A file this work tree has and no commit does is that lane's own cleanup; a file that is on main is what
# blocks every lane and needs consolidating. The old line read the same either way, so a lane could not tell whether it
# was looking at its own mess or at main's.
#   in the working tree, not on main  - HEAD does not carry it, so nothing has committed it
#   on main                           - origin/main carries it, so the page is already broken for everyone
#   committed on this branch          - HEAD carries it and origin/main does not: the fix belongs in this round
# A clone with no origin/main ref reports the third state, which is true of what it can see.
where_it_is() {
  [ "$IS_GIT" = 1 ] || return 0
  if ! git cat-file -e "HEAD:$1" 2>/dev/null; then
    echo "check-bundles:   it is in your working tree, not on main: nothing has committed it, so delete it or relink it" >&2
  elif git cat-file -e "origin/main:$1" 2>/dev/null; then
    echo "check-bundles:   it is on main: every lane's check fails until the rename is consolidated" >&2
  else
    echo "check-bundles:   it is committed on this branch and not on main: this round's commit has to carry the deletion" >&2
  fi
}

bad=0
n=0
for f in app-*.js; do
  [ -f "$f" ] || continue
  stable=0
  case "$f" in
    app-*.[0-9a-f][0-9a-f][0-9a-f][0-9a-f][0-9a-f][0-9a-f][0-9a-f][0-9a-f][0-9a-f][0-9a-f].js) stable=0 ;;
    *) stable=1 ;;
  esac
  want=$(printf '%s' "$f" | sed 's/^app-[0-9]*\.//; s/\.js$//')
  got=$(sha1sum "$f" | cut -c1-10)
  n=$((n + 1))
  if [ "$stable" = 0 ] && [ "$want" != "$got" ]; then
    echo "check-bundles: $f carries $got in its content but $want in its name - run node scripts/vp-relink.cjs $f, then commit the renamed file, the deletion of the old one and the index.html line together" >&2
    echo "check-bundles: a relink also records the new name in $MANIFEST - run node scripts/vp-relink.cjs $f, which writes it" >&2
    blame "$f" last
    bad=$((bad + 1))
  fi
done

if [ -f index.html ]; then
  grep -o 'app-[0-9][0-9]*\(\.[0-9a-f][0-9a-f]*\)\{0,1\}\.js' index.html 2>/dev/null | sort -u > "$TMP"
  while IFS= read -r named; do
    [ -n "$named" ] || continue
    if [ ! -f "$named" ]; then
      echo "check-bundles: index.html names $named and there is no such file in the tree, so the page asks for a script it does not have" >&2
      blame index.html last
      bad=$((bad + 1))
    fi
  done < "$TMP"
  for f in app-*.js; do
    [ -f "$f" ] || continue
    if ! grep -qxF "$f" "$TMP"; then
      echo "check-bundles: $f is in the tree and index.html does not name it, so the page never loads the bytes it carries - the rename was made and the old file was left behind" >&2
      blame "$f" add
      where_it_is "$f"
      bad=$((bad + 1))
    fi
  done
else
  echo "check-bundles: no index.html in $DIR, so nothing ties the bundles to the page" >&2
  bad=$((bad + 1))
fi

# The manifest half: what the tree shipped, in both namings. An entry the tree no longer carries is as dishonest as a bundle
# nothing recorded, so both directions are checked.
if [ "$n" -eq 0 ]; then
  # A tree with no app bundles has nothing to record. The page-names half above already refuses a page that names one.
  :
elif [ -f "$MANIFEST" ]; then
  for f in app-*.js; do
    [ -f "$f" ] || continue
    # Round w13: the decision changed here, and it changed on purpose. Round 11796 made the manifest the thing that ties a stable-named
    # bundle to its bytes; that rule can only hold by rewriting the manifest on every bundle round, which is the churn the stable name
    # exists to end. A stable bundle's bytes are tied instead by scripts/check-bundle-cache-bust.py - against the base, and against
    # sw.js's vp-shell-v<N> - so the manifest records the hashed bundles and says nothing about the stable ones.
    case "$f" in
      app-*.[0-9a-f][0-9a-f][0-9a-f][0-9a-f][0-9a-f][0-9a-f][0-9a-f][0-9a-f][0-9a-f][0-9a-f].js) ;;
      *) continue ;;
    esac
    got=$(sha1sum "$f" | cut -c1-10)
    rec=$(awk -v k="$f" '$1 == k { print $2 }' "$MANIFEST" 2>/dev/null | head -1)
    if [ -z "$rec" ]; then
      echo "check-bundles: $f is not recorded in $MANIFEST, so nothing says what bytes this tree shipped - run sh scripts/check-bundles.sh --write and commit the manifest with the bundle" >&2
      bad=$((bad + 1))
    elif [ "$rec" != "$got" ]; then
      if [ "$stable" = 0 ]; then
        echo "check-bundles: $f carries $got in its content and $MANIFEST records $rec - the bundle changed and its name did not: run node scripts/vp-relink.cjs $f and commit the renamed file, the deletion of the old one and the manifest it writes" >&2
      else
        echo "check-bundles: $f carries $got in its content and $MANIFEST records $rec - the bundle changed and nothing announced it. Its name is stable, so nothing in the name can carry the change: record the new bytes in this same commit with sh scripts/check-bundles.sh --write" >&2
      fi
      bad=$((bad + 1))
    fi
  done
  while IFS= read -r line; do
    k=$(printf '%s' "$line" | awk '{ print $1 }')
    [ -n "$k" ] || continue
    if [ ! -f "$k" ]; then
      echo "check-bundles: $MANIFEST records $k and the tree has no such file - run sh scripts/check-bundles.sh --write and commit the manifest with the bundles it describes" >&2
      bad=$((bad + 1))
    fi
  done < "$MANIFEST"
else
  echo "check-bundles: there is no $MANIFEST, so nothing records the bytes this tree shipped - run sh scripts/check-bundles.sh --write and commit it" >&2
  bad=$((bad + 1))
fi

# Round w13, from main: with a stable bundle name, the name no longer says whether the bytes changed - and a device that cached the old
# bytes under that name keeps them. The cache-bust check is called here so every gate that already runs this script asks that question
# too: a stable bundle whose bytes moved requires sw.js's vp-shell-v<n> to move with it.
if [ -f scripts/check-bundle-cache-bust.py ]; then
  python3 scripts/check-bundle-cache-bust.py --base "${BUNDLE_BASE:-origin/main}" || bad=$((bad + 1))
fi

# Round w13: two bundles for one number is the shape that stops every lane - the page can only name one, and the next round cannot tell
# which. It is a check of its own so it can be read on its own, and it is called here so every gate that already runs this script asks it.
if [ -f scripts/check-one-bundle-per-number.sh ]; then
  sh scripts/check-one-bundle-per-number.sh "$DIR" || bad=$((bad + 1))
fi

if [ "$bad" -ne 0 ]; then
  exit 1
fi
echo "check-bundles: $n app bundle(s) named by index.html and matching $MANIFEST"
exit 0
