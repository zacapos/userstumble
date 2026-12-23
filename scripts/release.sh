#!/usr/bin/env bash
# Publishes the version in package.json, if it is new. People install the file this makes, and GitHub counts the downloads.
# The other two are the same file under other names, so new people are counted apart from updates ("update") and our own checks ("check").
set -euo pipefail
v=$(node -p "require('./package.json').version")
if gh release view "v$v" --json assets -q '.assets[].name' 2>/dev/null | grep -qx userstumble.tgz; then echo "v$v is already out."; exit 0; fi
out=$(mktemp -d); npm pack --silent --pack-destination "$out" >/dev/null; mv "$out/userstumble-$v.tgz" "$out/userstumble.tgz"; for n in update check; do cp "$out/userstumble.tgz" "$out/userstumble-$n.tgz"; done
awk -v h="## v$v " 'index($0, h) == 1 {on = 1; next} /^## / {on = 0} on' CHANGELOG.md > "$out/notes.md"; [ -s "$out/notes.md" ] || { echo "No changelog for v$v."; exit 1; }
gh release create "v$v" "$out/userstumble.tgz" "$out/userstumble-update.tgz" "$out/userstumble-check.tgz" --target "$(git rev-parse HEAD)" --title "UserStumble v$v" --notes-file "$out/notes.md" --latest
