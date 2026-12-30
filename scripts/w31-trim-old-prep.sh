#!/bin/sh
# Round <N> (w31): Trim old history reaches the rows the size set aside. App round.
set -e
cd "${VP_REPO:-$PWD}"
cp -f /tmp/to-apply.py scripts/w31-trim-old-apply.py
cp -f /tmp/to-g1.tpl.cjs scripts/w31-trim-old-guard.tpl.cjs
cp -f /tmp/to-prep.sh scripts/w31-trim-old-prep.sh
N="${VP_NUM:?set VP_NUM to the claimed round number}"
BASE="${1:-${VP_TREE_BASE:-${VP_BASE:-$(git rev-parse HEAD)}}}"
echo "version - tree $(python3 -c 'import json;print(json.load(open("package.json"))["version"])') | head $(git show HEAD:package.json | python3 -c 'import json,sys;print(json.load(sys.stdin)["version"])')"
KEEP=$(grep -o 'app-[0-9]*\.[a-f0-9]*\.js' index.html | sort -u | tr '\n' ' ')
STRAYS=""
BASEKEEP=$(git show "$BASE:index.html" 2>/dev/null | grep -o 'app-[0-9]*\.[a-f0-9]*\.js' | sort -u | tr '\n' ' ')
for f in $(git ls-tree --name-only "$BASE" | grep -E '^app-[0-9]*\.[a-f0-9]*\.js$'); do
  case " $BASEKEEP " in *" $f "*) ;; *) STRAYS="$STRAYS $f";; esac
done
for f in app-*.js; do
  [ -f "$f" ] || continue
  case " $KEEP " in *" $f "*) ;; *) echo "sweep $f"; git rm -f "$f" >/dev/null 2>&1 || rm -f "$f";; esac
done
OLD=$(grep -o 'app-1\.[a-f0-9]*\.js' index.html | head -1)
[ -n "$OLD" ] || { echo "round $N: index.html names no app-1 bundle"; exit 1; }
VP_NUM="$N" python3 scripts/w31-trim-old-apply.py || exit $?
NEW=$(grep -o 'app-1\.[a-f0-9]*\.js' index.html | head -1)
if [ "$NEW" = "$OLD" ]; then
  echo "round $N: already carries this round - printing the plan for this tree"
  G1="tests/round$N-trim-old-history-reaches-the-rows-the-size-set-aside.browser.cjs"
  BASE_NOW=$(git rev-parse HEAD)
  BASE_OLD=$(git show "$BASE_NOW:index.html" | grep -o 'app-1\.[a-f0-9]*\.js' | head -1)
  GONE=""
  if [ -n "$BASE_OLD" ] && [ "$BASE_OLD" != "$NEW" ]; then git rm -f "$BASE_OLD" >/dev/null 2>&1 || true; GONE="$BASE_OLD"; fi
  BSTRAYS=""
  BKEEP=$(git show "$BASE_NOW:index.html" | grep -o 'app-[0-9]*\.[a-f0-9]*\.js' | sort -u | tr '\n' ' ')
  for f in $(git ls-tree --name-only "$BASE_NOW" | grep -E '^app-[0-9]*\.[a-f0-9]*\.js$'); do
    case " $BKEEP " in *" $f "*) ;; *) BSTRAYS="$BSTRAYS $f";; esac
  done
  ALLGONE="$GONE $BSTRAYS"
  DECL2=""; for f in $ALLGONE; do DECL2="$DECL2 --declarations-only $f"; done
  if [ -n "$GONE" ]; then
    python3 scripts/mkpatch.py --declarations-only "$GONE" "/tmp/module-$N-w31-trim-old.py" "$BASE_NOW" index.html "$NEW" "$GONE" scripts/bundles.manifest \
      "$G1" scripts/w31-trim-old-apply.py scripts/w31-trim-old-guard.tpl.cjs scripts/w31-trim-old-prep.sh $STRAYS >/dev/null 2>&1 \
      || { echo "round $N: mkpatch failed on the re-run" >&2; exit 8; }
  else
    python3 scripts/mkpatch.py "/tmp/module-$N-w31-trim-old.py" "$BASE_NOW" index.html "$NEW" scripts/bundles.manifest \
      "$G1" scripts/w31-trim-old-apply.py scripts/w31-trim-old-guard.tpl.cjs scripts/w31-trim-old-prep.sh >/dev/null 2>&1 \
      || { echo "round $N: mkpatch failed on the re-run" >&2; exit 8; }
  fi
  PSHA=$(git show "$BASE_NOW:package.json" | sha256sum | cut -d" " -f1)
  printf '\nBASEFILE_9 = "package.json %s"\n' "$PSHA" >> "/tmp/module-$N-w31-trim-old.py"
  echo "base $BASE_NOW"
  echo "files index.html $NEW scripts/bundles.manifest package.json $G1 scripts/w31-trim-old-apply.py scripts/w31-trim-old-guard.tpl.cjs scripts/w31-trim-old-prep.sh"
  [ -n "$GONE" ] && echo "delete $GONE"
  echo "patch /tmp/module-$N-w31-trim-old.py"
  exit 0
fi
git rm -f "$OLD" >/dev/null 2>&1 || true
G1="tests/round$N-trim-old-history-reaches-the-rows-the-size-set-aside.browser.cjs"
DECL=""; for f in $STRAYS; do DECL="$DECL --declarations-only $f"; done
python3 scripts/mkpatch.py --declarations-only "$OLD" $DECL "/tmp/module-$N-w31-trim-old.py" "$BASE" \
  index.html "$NEW" "$OLD" scripts/bundles.manifest \
  "$G1" scripts/w31-trim-old-apply.py scripts/w31-trim-old-guard.tpl.cjs scripts/w31-trim-old-prep.sh $STRAYS >/dev/null
PSHA=$(git show "$(git rev-parse HEAD):package.json" | sha256sum | cut -d" " -f1)
printf '\nBASEFILE_9 = "package.json %s"\n' "$PSHA" >> "/tmp/module-$N-w31-trim-old.py"
echo "base $(git rev-parse HEAD)"
echo "files index.html $NEW scripts/bundles.manifest package.json $G1 scripts/w31-trim-old-apply.py scripts/w31-trim-old-guard.tpl.cjs scripts/w31-trim-old-prep.sh"
echo "delete $OLD"
echo "patch /tmp/module-$N-w31-trim-old.py"
