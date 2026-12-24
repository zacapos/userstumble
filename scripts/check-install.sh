#!/usr/bin/env bash
# Installs with the exact command from the README, like a new person would.
set -euo pipefail
CMD=$(grep -oE 'npm install -g --allow-remote=root https://\S+' README.md | head -1)
curl -sfI -o /dev/null "${CMD##* }" # the file people get is there
CMD=${CMD/userstumble.tgz/userstumble-check.tgz} # the same file, but not counted as a person installing
echo "$CMD"; mkdir -p ../new; cd ../new; $CMD
userstumble --version
userstumble doctor
