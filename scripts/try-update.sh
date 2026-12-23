#!/usr/bin/env bash
# Installs this copy as if it were an old version, then checks it finds the newest release, installs it and comes back by itself.
set -euo pipefail
export USERSTUMBLE_CHECK=1 USERSTUMBLE_PORT=4797; T=$(mktemp -d); export USERSTUMBLE_HOME="$T/home"; [ "${RUNNER_OS:-}" = Windows ] && USERSTUMBLE_HOME=$(cygpath -w "$T/home")
want=$(curl -sI https://github.com/zacapos/userstumble/releases/latest | tr -d '\r' | sed -n 's#^[Ll]ocation: .*/tag/v##p'); mkdir "$T/old"
npm pack --silent --pack-destination "$T" >/dev/null; tar -xzf "$T"/userstumble-*.tgz -C "$T/old"
node -e "const f=process.argv[1],p=JSON.parse(require('fs').readFileSync(f));p.version='0.0.1';require('fs').writeFileSync(f,JSON.stringify(p))" "$T/old/package/package.json"
(cd "$T/old/package" && npm pack --silent >/dev/null && npm install -g --silent ./userstumble-0.0.1.tgz)
cd "$T"; [ "$(userstumble --version)" = 0.0.1 ]; userstumble connect --agent "Update check" --wait 45 --no-open > said.txt 2>&1 & waiting=$!
now() { curl -s http://localhost:4797/api/ping | sed -n 's/.*"version":"\([^"]*\)".*/\1/p'; }
for _ in $(seq 1 60); do sleep 1; [ "$(now)" = "$want" ] && break; done
cat "$T/home/server.log"; echo "Wanted $want. The page now runs $(now), the command says $(userstumble --version)."
[ "$(now)" = "$want" ] && [ "$(userstumble --version)" = "$want" ]; wait $waiting; cat said.txt; grep -q "Nothing to do yet" said.txt; userstumble stop
