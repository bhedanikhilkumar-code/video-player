#!/bin/sh
# scripts/prep-tree.sh - the two calls a prep makes so it can run in a stack as well as alone.
#
# Round 13328 (downloader): a stack's rounds are cumulative - round two's prep applies to the tree round one left - and land.py
# refuses a round-2 prep that resets the tree, because a reset wipes the round below it. Nearly every lane's prep starts with
# fetch + reset --hard, so nearly every lane could not stack, and the landing lock stayed the bottleneck at every lane's expense.
#
# The convention is three lines in a prep:
#
#     . scripts/prep-tree.sh
#     base=$(vp_prep_begin)          # resets when it is alone, leaves the tree alone when it is round 2+ of a stack
#     ...apply this round's change...
#     vp_prep_end "$base" /tmp/module-<n>-<slug>.py <the files this round lands>
#
# A prep that uses it behaves exactly as it did before when it is invoked normally, and a stack can run it without wiping the
# round below. land.py sets VP_STACK=1 and VP_STACK_ROUND=<n> for every prep it runs as part of a stack, and its refusal of a
# resetting prep lifts for a round whose prep names this file - the declaration is mechanical and greppable, not a promise.

vp_stack_mode() {
    [ "${VP_STACK:-0}" = "1" ] || return 1
    [ "${VP_STACK_ROUND:-1}" -gt 1 ] 2>/dev/null || return 1
    return 0
}

# Print the base this round applies onto. Alone: fetch and reset to $1 (or origin/main), exactly as preps have always done.
# In a stack, round 2+: leave the tree exactly as the round below left it and answer with the current HEAD.
vp_prep_begin() {
    if vp_stack_mode; then
        git rev-parse HEAD
        return 0
    fi
    git fetch origin main --quiet
    if [ -n "$1" ]; then BASE="$1"; else BASE="$(git ls-remote origin refs/heads/main | awk '{print $1}')"; fi
    [ -n "$BASE" ] || { echo "prep: could not read origin/main" >&2; exit 9; }
    git rev-parse --verify --quiet "$BASE^{commit}" >/dev/null || git fetch origin "$BASE" --quiet || true
    git rev-parse --verify --quiet "$BASE^{commit}" >/dev/null || { echo "prep: base $BASE is not in this clone" >&2; exit 9; }
    git reset --hard "$BASE" >/dev/null
    [ "$(git rev-parse HEAD)" = "$BASE" ] || { echo "prep: HEAD is not the base after the reset" >&2; exit 9; }
    for f in app-*.js; do [ -e "$f" ] || continue; git cat-file -e "$BASE:$f" 2>/dev/null || rm -f "$f"; done
    printf '%s\n' "$BASE"
}

# Regenerate the module against the tree this round produced and print the plan land.py reads. The base is the one the round
# applied onto: in a stack that is the commit below it, so the module declares hashes for the tree it will be committed on.
vp_prep_end() {
    BASE="$1"; MODULE="$2"; shift 2
    python3 scripts/mkpatch.py "$MODULE" "$BASE" "$@" >/dev/null
    echo "base $BASE"
    echo "files $*"
    echo "delete "
    echo "patch $MODULE"
}
