#!/usr/bin/env bash
# Run from the root, retaining the joint and multi-day preparation outputs.
set -euo pipefail
dir=$(realpath -- "$1")
export OMP_NUM_THREADS="${OMP_NUM_THREADS:-14}"
if compgen -G "$dir/rs[lg]*-*.txt" > /dev/null; then
  echo "Choose a scratch directory free of old segmented outputs." >&2
  exit 1
fi
node research/prepare-segments.cjs "$dir"
g++ -std=c++17 -O3 -march=native -fopenmp research/check-segment-weights.cpp -o "$dir/check-weights"
"$dir/check-weights"
g++ -std=c++17 -O3 -march=native -fopenmp research/segmented-orbit.cpp -o "$dir/segment-fit"
"$dir/segment-fit" "$dir" glgm3 rsl
"$dir/segment-fit" "$dir" grgm1200a rsg
node research/build-joint.cjs "$dir" segments
