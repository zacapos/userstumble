#!/usr/bin/env bash
# Starts the Mac test for the newest copy, if it passed the other tests and needs one. Run by .github/workflows/health.yml.
set -euo pipefail
sha=$(gh api "repos/$GH_REPO/commits/main" -q .sha); no() { echo "No Mac test now: $1"; exit 0; }
other=$(gh run list -w test.yml -c "$sha" -b main -L 1 --json conclusion -q '.[] | if .conclusion == "" then "running" else .conclusion end') # none at all: a small fix, tested before it went in
[ -z "$other" ] || [ "$other" = success ] || no "the other tests have not passed"
runs=$(gh run list -w mac.yml -L 30 --json databaseId,displayTitle,status,createdAt -q "[.[] | select(.displayTitle == \"Mac $sha\")]")
[ "$(jq '[.[] | select(.status != "completed" or (now - (.createdAt | fromdate)) < 3000)] | length' <<< "$runs")" = 0 ] || no "one is waiting, or was just tried"
for id in $(jq -r '.[].databaseId' <<< "$runs"); do # the newest one that really got a Mac
  read -r result hours < <(gh api "repos/$GH_REPO/actions/runs/$id/jobs" -q '.jobs[] | select(.name == "mac") | "\(.conclusion) \((now - (.completed_at | fromdate)) / 3600 | floor)"') || continue
  case "$result" in success) [ "$hours" -ge 6 ] || no "it passed $hours hours ago"; break ;; failure|timed_out) [ "$hours" -ge 24 ] || no "it failed $hours hours ago"; break ;; esac
done
gh workflow run mac.yml --ref mac -f sha="$sha"; echo "Mac test asked for."
