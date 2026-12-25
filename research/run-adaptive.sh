#!/usr/bin/env bash
# Start from a completed research/run-segments.sh scratch directory.
set -euo pipefail
dir=$(realpath -- "$1")
export OMP_NUM_THREADS="${OMP_NUM_THREADS:-14}"
if compgen -G "$dir/a[lg]*-[0-9]*.noise" > /dev/null; then
  echo "Use a directory free of earlier adaptive fits." >&2
  exit 1
fi
g++ -std=c++17 -O3 -march=native -fopenmp research/check-adaptive.cpp -o "$dir/check-adaptive"
"$dir/check-adaptive" "$dir" "$dir/check80"
g++ -std=c++17 -O3 -march=native -fopenmp research/adaptive-orbit.cpp -o "$dir/adaptive-fit"
"$dir/adaptive-fit" "$dir" glgm3 al
"$dir/adaptive-fit" "$dir" grgm1200a ag
node research/build-joint.cjs "$dir" adaptive
