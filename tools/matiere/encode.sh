#!/bin/bash
set -eu
cd "$(dirname "$0")"
mkdir -p surfaces ../../assets/matiere
node pack.mjs
for f in trame normales; do
  node_modules/basisu/bin/linux/x64_sse/basisu -max_threads 3 -file surfaces/$f.png -ktx2 -mipmap -linear -q 205 -comp_level 1 -output_file ../../assets/matiere/$f.ktx2 >surfaces/$f.log 2>&1
  tail -3 surfaces/$f.log
done
EGL_PLATFORM=surfaceless node room.mjs
