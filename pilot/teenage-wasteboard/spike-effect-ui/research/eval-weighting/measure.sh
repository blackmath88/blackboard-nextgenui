#!/bin/sh
# Change-step measurement: diff every file of each variant (and the shared files) against baseline/.
# Run from research/eval-weighting/. Prints, per file: lines added, lines removed (diff -u body, headers excluded).
cd "$(dirname "$0")"
count() { # $1 baseline file, $2 final file
  diff -u "$1" "$2" | awk 'NR>2 && /^\+/ {a++} NR>2 && /^-/ {r++} END {printf "+%d -%d", a+0, r+0}'
}
for dir in shared a-independent b-visual-primitives c-interaction-logic d-capability e-configurable; do
  echo "== $dir"
  if [ "$dir" = shared ]; then files="data.ts spec/spec.ts node-shim.d.ts tsconfig.json"; else files=$(cd $dir && ls *.ts | sed "s|^|$dir/|"); fi
  for f in $files; do
    if [ -f "baseline/$f" ]; then
      if cmp -s "baseline/$f" "$f"; then echo "   unchanged     $f"; else printf '   %-12s %s\n' "$(count baseline/$f $f)" "$f"; fi
    else echo "   NEW           $f"; fi
  done
  [ "$dir" = shared ] || printf '   size: baseline src %s, final src %s, baseline tests %s, final tests %s\n' \
    "$(ls baseline/$dir/*.ts | grep -v test | xargs cat | wc -l | tr -d ' ')" "$(ls $dir/*.ts | grep -v test | xargs cat | wc -l | tr -d ' ')" \
    "$(cat baseline/$dir/*.test.ts | wc -l | tr -d ' ')" "$(cat $dir/*.test.ts | wc -l | tr -d ' ')"
done
