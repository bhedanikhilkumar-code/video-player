#!/usr/bin/env bash
set -euo pipefail
: "${VP_TAG:?Set VP_TAG to the verified source tag}"
node scripts/release-version.mjs "$VP_TAG"
VERSION=$(node -p 'require("./package.json").version')
NAME=$(node -p 'require("./package.json").name')
REGISTRY=https://npm.pkg.github.com
# 2026-12-16: the package build strips comments with acorn, a devDependency (scripts/strip-script.mjs).
# A worktree the lanes are using already has it; a clean one does not. Install only when it is missing,
# because npm ci deletes and reinstalls node_modules and this script runs inside a live worktree. A parser
# that still cannot resolve stops here, with a sentence, instead of failing later inside the build.
if ! node -e "require.resolve('acorn')" >/dev/null 2>&1; then
  npm ci --ignore-scripts --no-audit --no-fund
fi
if ! node -e "require.resolve('acorn')" >/dev/null 2>&1; then
  echo "Not publishing $VP_TAG: the package build strips with acorn, a devDependency, and this worktree still cannot resolve it after npm ci --ignore-scripts --no-audit --no-fund." >&2
  exit 1
fi
npm run build:package
# Archive metadata follows the source commit, making safe reruns byte-identical.
SOURCE_TIME=$(git show -s --format=%ct HEAD)
find dist/video-player -exec touch -h -d "@$SOURCE_TIME" {} +
(cd dist && find video-player -type f -print | LC_ALL=C sort | zip -X -q "video-player-$VERSION.zip" -@)
npm pack ./dist/video-player --pack-destination dist
# Round 12669 (lane 13): the parity check below used to run only after the publish, against a fresh registry download - and a
# published version is immutable, so a tarball that lost a file could be caught but never replaced. The same comparison
# runs on the tarball npm just packed, before anything is published. The registry comparison stays where it is: that one
# proves the registry holds what was published, which is a different fact from what was packed.
packed_tgz=$(ls -t dist/*.tgz | head -1)
sh scripts/check-packed-parity.sh dist/video-player "$packed_tgz"
# Round 14038 (w22): the parity check proves the tarball matches the built directory. The ZIP was compared to nothing,
# and nothing asked whether a file in either archive is one the package may ship. Both questions are answered here,
# before the release is created, so a mismatch stops the release instead of being published twice.
python3 scripts/check-release-assets.py --built dist/video-player --zip "dist/video-player-$VERSION.zip" --tarball "$packed_tgz"
(cd dist && sha256sum ./*.zip ./*.tgz > SHA256SUMS.txt)
# Round 14015 (w22): the body names the round this tag landed and quotes its row in rounds/NUMBERS.md, then the
# distribution paragraph. One body for every release said only that something shipped, never what.
python3 scripts/release-notes.py "$VP_TAG" > dist/release-notes.md
if gh release view "$VP_TAG" --json isDraft,tagName > dist/existing-release.json 2>dist/release-error.log; then
  test "$(node -p 'require("./dist/existing-release.json").tagName')" = "$VP_TAG"
else
  if ! grep -qi 'release not found' dist/release-error.log; then cat dist/release-error.log; exit 1; fi
  gh release create "$VP_TAG" --verify-tag --draft --title "Video Player $VP_TAG" --notes-file dist/release-notes.md
fi
mkdir -p dist/remote-assets
for file in dist/*.zip dist/*.tgz dist/SHA256SUMS.txt; do
  asset=$(basename "$file")
  if gh release download "$VP_TAG" --pattern "$asset" --dir dist/remote-assets >dist/asset-download.log 2>&1; then
    cmp "$file" "dist/remote-assets/$asset"
  else
    if ! grep -Eqi 'no assets|no matches' dist/asset-download.log; then cat dist/asset-download.log; exit 1; fi
    gh release upload "$VP_TAG" "$file"
  fi
done
# An authentication/network error is never treated as a missing version.
if npm view "$NAME@$VERSION" version --registry="$REGISTRY" >dist/registry-version.txt 2>dist/registry-error.log; then
  test "$(tr -d '\r\n' < dist/registry-version.txt)" = "$VERSION"
else
  if ! grep -q E404 dist/registry-error.log; then cat dist/registry-error.log; exit 1; fi
  # latest-guard: start
  # Round w13p, from main and the v87.9 hole: a queued run for an older tag can finish after a newer version published,
  # and publishing it as latest would move that tag backwards. Refusing outright was right about latest and wrong about
  # everything else - 87.9.0 never reached the registry, so a round that shipped has a tag, a Release and no package, and
  # every release run since reports it as a hole. A version behind latest publishes under a dist-tag of its own: the
  # registry holds the version, latest does not move, and the trail closes. The block decides the tag; the publish below
  # carries it, so a caller that stubs npm still only sees the decision.
  DIST_TAG=""
  if LATEST=$(npm view "$NAME" dist-tags.latest --registry="$REGISTRY" 2>dist/latest-error.log); then
    LATEST=$(printf '%s' "$LATEST" | tr -d '\r\n')
    if [ -n "$LATEST" ] && [ "$LATEST" != "$VERSION" ] &&
       [ "$(printf '%s\n%s\n' "$LATEST" "$VERSION" | sort -V | tail -1)" != "$VERSION" ]; then
      DIST_TAG="legacy-$VERSION"
      echo "Publishing $VERSION under the dist-tag $DIST_TAG: latest is already $LATEST, so this version does not take latest."
    fi
  else
    if ! grep -q E404 dist/latest-error.log; then cat dist/latest-error.log; exit 1; fi
  fi
  # latest-guard: end
  npm publish ./dist/video-player --registry="$REGISTRY" ${DIST_TAG:+--tag "$DIST_TAG"}
fi
mkdir -p dist/registry-check
(cd dist/registry-check && npm pack "$NAME@$VERSION" --registry="$REGISTRY" && tar -xzf ./*.tgz)
diff -rq dist/video-player dist/registry-check/package
# Only a byte-for-byte verified registry download makes the release visible.
if gh release view "$VP_TAG" --json isDraft --jq .isDraft | grep -qx true; then
  gh release edit "$VP_TAG" --draft=false
fi
gh release view "$VP_TAG" --json url,isDraft,tagName
