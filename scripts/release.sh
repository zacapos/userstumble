#!/usr/bin/env bash
# Publishes the version in package.json, if it is new. People install the file this makes, and GitHub counts the downloads.
# The "check" copy is the same file, used by our own automatic checks so they do not add to that count.
set -euo pipefail
v=$(node -p "require('./package.json').version")
if gh release view "v$v" --json assets -q '.assets[].name' 2>/dev/null | grep -qx userstumble.tgz; then echo "v$v is already out."; exit 0; fi
out=$(mktemp -d); npm pack --silent --pack-destination "$out" >/dev/null; mv "$out/userstumble-$v.tgz" "$out/userstumble.tgz"; cp "$out/userstumble.tgz" "$out/userstumble-check.tgz"
awk -v h="## v$v " 'index($0, h) == 1 {on = 1; next} /^## / {on = 0} on' CHANGELOG.md > "$out/notes.md"; [ -s "$out/notes.md" ] || { echo "No changelog for v$v."; exit 1; }
gh release create "v$v" "$out/userstumble.tgz" "$out/userstumble-check.tgz" --target "$(git rev-parse HEAD)" --title "UserStumble v$v" --notes-file "$out/notes.md" --latest
