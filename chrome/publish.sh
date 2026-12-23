#!/bin/sh
# Puts the built extension on GitHub, where installed copies look every hour (src/ext/up.js).
# Use: sh publish.sh        test channel, branch chrome-beta
#      sh publish.sh main   everyone, branch chrome-main: only when that was asked for
# First: a higher version in package.json, a line in src/news.js, and everything committed and pushed to beta.
set -e
cd "$(dirname "$0")"
CH=${1:-beta}
case $CH in beta | main) ;; *) echo "Gebruik: sh publish.sh [main]"; exit 1 ;; esac
stop() { echo "FOUT: $1"; exit 1; }
[ -z "$(git status --porcelain .)" ] || stop "er zijn wijzigingen die nog niet gecommit zijn"
git fetch -q origin beta
git merge-base --is-ancestor HEAD origin/beta || stop "push eerst naar beta"
node --test "test/*.test.mjs" > /dev/null || stop "de tests slagen niet"
if [ "$CH" = main ]; then node build.mjs --main > /dev/null; else node build.mjs > /dev/null; fi
grep -q "toledo-mobile/chrome-$CH/" dist/*/up.js || stop "de bouw kijkt niet naar chrome-$CH"
V=$(node -p "require('./dist/manifest.json').version")

# the branch holds nothing but the build: a new commit on top of the version before it
PARENT=
if git fetch -q origin "refs/heads/chrome-$CH" 2> /dev/null; then
  PARENT="-p $(git rev-parse FETCH_HEAD)"
  OLD=$(git show FETCH_HEAD:manifest.json | node -p "JSON.parse(require('fs').readFileSync(0, 'utf8')).version")
  node --input-type=module -e "import { newer } from './src/ext/version.js'; process.exit(newer('$V', '$OLD') ? 0 : 1)" || stop "$V is niet nieuwer dan $OLD, dat er al staat"
fi
GIT_DIR=$(git rev-parse --absolute-git-dir) GIT_INDEX_FILE=$(mktemp -u)
export GIT_DIR GIT_INDEX_FILE
(cd dist && git --work-tree=. add -A -f .)
# GitHub hands out update.json up to five minutes late. The files it named then have to be there still, so the last versions stay.
if [ -n "$PARENT" ]; then
  B=${PARENT#-p }
  for D in $(git ls-tree -d --name-only "$B" | grep -E '^[0-9]+\.[0-9]+\.[0-9]+$' | sort -t. -k1,1n -k2,2n -k3,3n | tail -4) $(git ls-tree -d --name-only "$B" lib/); do
    [ -n "$(git ls-files "$D" | head -1)" ] || git read-tree --prefix="$D/" "$B:$D"
  done
fi
C=$(git commit-tree "$(git write-tree)" $PARENT -m "Toledo Desktop $V${NOTE:+

$NOTE}")
rm -f "$GIT_INDEX_FILE"
git push -q origin "$C:refs/heads/chrome-$CH"
echo "Versie $V staat op chrome-$CH. Geïnstalleerde extensies halen ze binnen het uur op."
