#!/usr/bin/env bash
# Export this worktree's workbench (+ concept prototypes) to a disposable /tmp tree and run the
# design screenshot harness inside the bubblewrap verification sandbox. Evidence is copied to <out>.
#   bash scripts/design-run.sh <out-dir> '<config-json>' [stages]
set -euo pipefail
OUT=$1; CONFIG=${2:-'{}'}; STAGES=${3:-dev}
HERE=$(cd "$(dirname "$0")/.." && pwd -P); REPO=$(cd "$HERE/../.." && pwd -P)
W=$(mktemp -d /tmp/bb-design-src.XXXXXX); EV=$(mktemp -d /tmp/bb-design-ev.XXXXXX)
( cd "$REPO" && git ls-files -z --cached --others --exclude-standard pilot/foldkit-workbench | tar --null -T - -cf - | tar -x -C "$W" )
rm -rf "$W/pilot/foldkit-workbench/dist"
mkdir -p "$W/pilot/foldkit-workbench/concepts"
cp "$REPO"/docs/design/concepts/*.html "$W/pilot/foldkit-workbench/concepts/" 2>/dev/null || true
printf '%s' "$CONFIG" > "$W/pilot/foldkit-workbench/scripts/design-shots.config.json"
set +e
bash "$HERE/scripts/verify/sandbox.sh" studio "$W" "$HERE/node_modules" "$EV" --stages "$STAGES" --harness design
rc=$?
set -e
mkdir -p "$OUT"; cp -r "$EV"/. "$OUT"/; rm -rf "$W" "$EV"
exit $rc
