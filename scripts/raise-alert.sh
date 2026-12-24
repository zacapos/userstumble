#!/usr/bin/env bash
# Puts what went wrong on the "alert" branch. Used by .github/workflows/alert.yml.
set -euo pipefail
new=$(mktemp -d)
{ echo "Check: $1"; echo "Run: https://github.com/$GH_REPO/actions/runs/$2"; echo "When: $(date -u +%FT%TZ)"; echo
  gh run view "$2" --json jobs -q '.jobs[] | select(.conclusion != "success" and .conclusion != "skipped") | "Failed: " + .name + " / " + ([.steps[] | select(.conclusion == "failure") | .name] | join(", "))' || true
  echo; echo "Last lines of the log:"; for j in $(gh run view "$2" --json jobs -q '.jobs[] | select(.conclusion == "failure" or .conclusion == "timed_out") | .databaseId'); do gh api "repos/$GH_REPO/actions/jobs/$j/logs"; done 2>/dev/null | sed 's/\x1b\[[0-9;]*m//g' | tail -150 | cut -c1-300 || true; } > "$new/ALERT.txt"
cd "$new"; git init -q -b alert; git add ALERT.txt
git -c user.name=github-actions -c user.email=actions@users.noreply.github.com commit -qm "A check failed: $1"
git push -qf "https://x-access-token:$GH_TOKEN@github.com/$GH_REPO.git" alert; echo "Alert raised."
