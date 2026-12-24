#!/usr/bin/env bash
# Run at the repository root with Node 24 and a C++17 compiler supporting OpenMP.
set -euo pipefail
dir=$(realpath -- "$1")
export OMP_NUM_THREADS="${OMP_NUM_THREADS:-12}"
for file in od-a.json od-b.json de440s.bsp; do
  test -f "$dir/$file" || { echo "Missing $dir/$file" >&2; exit 1; }
done
if compgen -G "$dir/[lg][1456]-*.txt" > /dev/null; then
  echo "Use a fresh output directory to avoid mixing earlier fits with this run." >&2
  exit 1
fi
g++ -std=c++17 -O3 -march=native -fopenmp -Wall research/multiday.cpp -o "$dir/multi"
g++ -std=c++17 -O3 -march=native -fopenmp research/check-multiday.cpp -o "$dir/check-field"
node research/prepare-multiday.cjs "$dir"
for field in glgm3 grgm1200a; do
  "$dir/check-field" "$dir/$field.field" > "$dir/$field.samples"
done
node research/check-multiday.cjs "$dir"
"$dir/multi" "$dir" glgm3 l1
for pair in 0:4 -12:5 12:6; do
  node research/prepare-multiday.cjs "$dir" refine "${pair%:*}"
  "$dir/multi" "$dir" grgm1200a "g${pair#*:}"
  "$dir/multi" "$dir" glgm3 "l${pair#*:}"
done
node research/build-multiday.cjs "$dir"
