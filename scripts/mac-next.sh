#!/usr/bin/env bash
# What happens after a Mac test. Run by .github/workflows/mac.yml.
set -euo pipefail
case "$RESULT" in
  success) gh workflow run release.yml --ref main -f sha="$SHA" ;;
  failure)
    if [ "$AGAIN" != yes ]; then echo "First failure, trying again."; gh workflow run mac.yml --ref mac -f sha="$SHA" -f again=yes
    else # one alert per problem
      known=$(curl -sf "https://raw.githubusercontent.com/$GH_REPO/health/health.json" | jq --arg s "$SHA" '[.problems[] | select(.check == "Mac" and .fixed == null and .sha != $s)] | length' || echo 0)
      [ "$known" != 0 ] && echo "Already known, no second alert." || bash scripts/raise-alert.sh Mac "$1"
    fi ;;
  *) echo "GitHub had no free Mac. It is tried again later." ;;
esac
gh workflow run health.yml --ref main
