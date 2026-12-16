#!/usr/bin/env bash
set -euo pipefail
VERSION=$(node -p "parseInt(require('./package.json').version, 10)")
TAG="v${VERSION}"
TITLE="Verdant Horizons v${VERSION}"
APK="verdant-horizons.apk"
URL="https://github.com/$GITHUB_REPOSITORY/releases/latest/download/$APK"
cp release-apk/app-debug.apk "$APK"
test -s "$APK"

latest_tag() { gh api "repos/$GITHUB_REPOSITORY/releases/latest" --jq .tag_name; }
download_latest() { curl --fail --location --retry 2 --max-time 120 --output "$1" "$URL"; }
verify_latest() {
  [ "$(latest_tag)" = "$1" ] && download_latest latest-check.apk &&
    cmp "$2" latest-check.apk && [ "$(latest_tag)" = "$1" ]
}
verify_tag() { test "$(git rev-parse "refs/tags/$TAG^{commit}")" = "$GITHUB_SHA"; }

git fetch origin --tags
if git show-ref --verify --quiet "refs/tags/$TAG"; then
  verify_tag
fi
if ! gh release view "$TAG" --json tagName > /dev/null 2>&1; then
  gh release create "$TAG" "$APK" --draft --target "$GITHUB_SHA" --title "$TITLE" \
    --notes "Versione compilata da main (${GITHUB_SHA::7}). Scarica verdant-horizons.apk e aprilo sul telefono; si installa sopra la precedente senza perdere i dati."
fi
gh release view "$TAG" --json isDraft,isPrerelease,name,targetCommitish,assets > release.json
python3 -c 'import json,os,sys; r=json.load(open("release.json")); assert r["name"]==sys.argv[1] and not r["isPrerelease"]; assert r["targetCommitish"]==os.environ["GITHUB_SHA"]; assert any(a["name"]=="verdant-horizons.apk" and a["size"]==os.path.getsize("verdant-horizons.apk") for a in r["assets"])' "$TITLE"
mkdir -p verified-release
gh release download "$TAG" --pattern "$APK" --dir verified-release
cmp "$APK" "verified-release/$APK"
IS_DRAFT=$(gh release view "$TAG" --json isDraft --jq .isDraft)
if [ "$IS_DRAFT" = false ]; then
  verify_tag
elif [ "$IS_DRAFT" != true ]; then
  exit 1
fi
# A successful rerun must still verify the actual public download.
if [ "$(latest_tag)" = "$TAG" ]; then
  test "$IS_DRAFT" = false
  verify_latest "$TAG" "$APK"
  exit 0
fi

# Refuse obsolete builds, including retries of a previously published release.
git fetch origin main
git merge-base --is-ancestor "$GITHUB_SHA" FETCH_HEAD
git diff --name-only -z "$GITHUB_SHA" FETCH_HEAD | python3 -c 'import sys; assert all(x.endswith(b".md") for x in sys.stdin.buffer.read().split(b"\0") if x), "main advanced beyond documentation"'
# Verify the existing public fallback against GitHub asset metadata before promotion.
gh api "repos/$GITHUB_REPOSITORY/releases/latest" > previous-release.json
PREVIOUS=$(python3 -c 'import json,re,sys; r=json.load(open("previous-release.json")); tag=r["tag_name"]; m=re.fullmatch(r"Verdant Horizons v([0-9]+)",r["name"]); assert m and int(m[1]) < int(sys.argv[1]); assert tag=="apk" or tag=="v"+m[1]; assert not r["draft"] and not r["prerelease"]; a=[a for a in r["assets"] if a["name"]=="verdant-horizons.apk" and a["state"]=="uploaded"]; assert len(a)==1 and a[0]["size"]>0; d=a[0]["digest"]; assert re.fullmatch(r"sha256:[0-9a-f]{64}",d); print(tag,d[7:])' "$VERSION")
read -r PREVIOUS_TAG PREVIOUS_DIGEST <<< "$PREVIOUS"
download_latest previous.apk
printf '%s  %s\n' "$PREVIOUS_DIGEST" previous.apk | sha256sum --check --status
test "$(latest_tag)" = "$PREVIOUS_TAG"
# Record recovery information before any public mutation (also visible in Actions logs).
printf 'Rollback: %s sha256:%s; candidato %s commit %s\n' "$PREVIOUS_TAG" "$PREVIOUS_DIGEST" "$TAG" "$GITHUB_SHA" | tee -a "${GITHUB_STEP_SUMMARY:?}"
rollback_latest() {
  status=$?
  trap - EXIT
  if [ "$status" -ne 0 ]; then
    if latest=$(latest_tag); then
      if [ "$latest" = "$TAG" ]; then
        # An error response does not prove that the edit was not applied.
        gh release edit "$PREVIOUS_TAG" --latest || true
      fi
      if verify_latest "$PREVIOUS_TAG" previous.apk; then
        echo "::warning::Rollback verificato: $PREVIOUS_TAG, APK identico"
      else
        echo "::error::Rollback non verificato: recupero manuale di $PREVIOUS_TAG (sha256:$PREVIOUS_DIGEST)"
      fi
    else
      echo "::error::Latest non leggibile: recupero manuale di $PREVIOUS_TAG (sha256:$PREVIOUS_DIGEST)"
    fi
  fi
  exit "$status"
}
# Do not replace a release that changed while the fallback was being checked.
test "$(latest_tag)" = "$PREVIOUS_TAG"
trap rollback_latest EXIT
if [ "$IS_DRAFT" = true ]; then
  gh release edit "$TAG" --draft=false --latest
else
  gh release edit "$TAG" --latest
fi
git fetch origin --tags
verify_tag
verify_latest "$TAG" "$APK"
