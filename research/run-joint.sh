#!/usr/bin/env bash
# Use the scratch directory produced by research/run-multiday.sh.
set -euo pipefail
dir=$(realpath -- "$1")
export OMP_NUM_THREADS="${OMP_NUM_THREADS:-12}"
if compgen -G "$dir/j[lg]-*.txt" > /dev/null; then
  echo "Use a directory without earlier joint outputs to avoid mixing fits." >&2
  exit 1
fi
node research/prepare-joint.cjs "$dir"
g++ -std=c++17 -O3 -march=native -fopenmp research/joint-orbit.cpp -o "$dir/joint"
"$dir/joint" "$dir" glgm3 jl
"$dir/joint" "$dir" grgm1200a jg
node research/build-joint.cjs "$dir"
