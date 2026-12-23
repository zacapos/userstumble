#!/usr/bin/env bash
# Checks that the website is up and shows the setup message people need.
SITE=${1:-https://zacapos.github.io/userstumble}; bad=0
for p in "" setup.html changelog.html terms.html privacy.html licence.html security.html; do
  code=$(curl -sL --retry 3 --retry-all-errors --max-time 30 -o /dev/null -w '%{http_code}' "$SITE/$p"); echo "$code /$p"; [ "$code" = 200 ] || bad=1
done
curl -sL --retry 3 --max-time 30 "$SITE/setup.html" | grep -q "npm install -g --allow-remote=root https://github.com/zacapos/userstumble/" && echo "The setup message is there" || { echo "The setup message is missing"; bad=1; }
exit $bad
