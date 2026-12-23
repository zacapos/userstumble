#!/usr/bin/env bash
# Is this branch a small, safe fix? Only then may it go live without the owner looking first.
set -euo pipefail
BASE=${1:-origin/main}; no() { echo "Needs the owner: $1"; exit 1; }
[ "$(git merge-base "$BASE" HEAD)" = "$(git rev-parse "$BASE")" ] || no "it is not based on the newest version"
files=$(git diff --name-only --no-renames "$BASE" HEAD); [ -n "$files" ] || no "it changes nothing"
while read -r f; do case "$f" in src/update.js|src/accounts.js) no "it changes $f" ;; bin/*|src/*.js|web/*.js|web/*.css|web/*.html|test/*.js|docs/GUIDE.md|README.md|CHANGELOG.md) ;; *) no "it changes $f" ;; esac; done <<< "$files"
[ -z "$(git diff --name-only --no-renames --diff-filter=D "$BASE" HEAD)" ] || no "it deletes a file"
read -r add del < <(git diff --numstat --no-renames "$BASE" HEAD | awk '{a+=$1; d+=$2} END {print a+0, d+0}')
[ "$(echo "$files" | wc -l)" -le 8 ] && [ $((add + del)) -le 120 ] || no "it is too big ($add added, $del removed)"
[ "$(git diff --numstat --no-renames "$BASE" HEAD -- test | awk '{d+=$2} END {print d+0}')" -eq 0 ] || no "it changes or removes an existing test"
if git diff --no-renames "$BASE" HEAD -- src bin web | grep -E '^\+' | grep -qiE "https?://[a-z]|child_process|eval\(|process\.env"; then no "it touches something sensitive"; fi
echo "Small fix: $add added, $del removed."
