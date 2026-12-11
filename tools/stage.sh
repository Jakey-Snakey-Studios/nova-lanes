#!/bin/bash
# Builds the game from src/, puts that build on the hidden test page (next/), then puts the public page file back as it was.
# Use this instead of running the steps by hand: staging after "git checkout index.html" quietly puts the OLD public build on the test page (it happened on Dec 11).
# Usage: bash tools/stage.sh        (from the repo folder)
set -e
cd "$(dirname "$0")/.."
bash src/build.sh >/dev/null
node --check /tmp/nl_mod.mjs
python3 tools/mkstage.py .
python3 tools/mksw.py . next
python3 tools/mkuitest.py .
python3 tools/mknogl.py .
git checkout index.html
echo "Staged. The public page file is unchanged; next/ holds the new build."
