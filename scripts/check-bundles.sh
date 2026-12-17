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
DIR=${1:-.}
[ -d "$DIR" ] || { echo "check-bundles: no such directory: $DIR" >&2; exit 2; }
cd "$DIR" || { echo "check-bundles: cannot enter $DIR" >&2; exit 2; }
TMP=$(mktemp) || exit 2
trap 'rm -f "$TMP"' EXIT INT TERM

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
  case "$f" in
    app-*.[0-9a-f][0-9a-f][0-9a-f][0-9a-f][0-9a-f][0-9a-f][0-9a-f][0-9a-f][0-9a-f][0-9a-f].js) ;;
    *) echo "check-bundles: $f is an app bundle whose name carries no ten-hex hash, so nothing ties the name to the bytes" >&2
       blame "$f" add
       bad=$((bad + 1)); continue ;;
  esac
  want=$(printf '%s' "$f" | sed 's/^app-[0-9]*\.//; s/\.js$//')
  got=$(sha1sum "$f" | cut -c1-10)
  n=$((n + 1))
  if [ "$want" != "$got" ]; then
    echo "check-bundles: $f carries $got in its content but $want in its name - run node scripts/vp-relink.cjs $f, then commit the renamed file, the deletion of the old one and the index.html line together" >&2
    blame "$f" last
    bad=$((bad + 1))
  fi
done

if [ -f index.html ]; then
  grep -o 'app-[0-9][0-9]*\.[0-9a-f][0-9a-f]*\.js' index.html 2>/dev/null | sort -u > "$TMP"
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

if [ "$bad" -ne 0 ]; then
  exit 1
fi
echo "check-bundles: $n app bundle(s) named by their own content hash and pointed at by index.html"
exit 0
