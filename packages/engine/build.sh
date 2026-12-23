#!/usr/bin/env bash
# Compiles Fairy-Stockfish to WebAssembly (Section 5.3 of DESIGN.md) and puts the result into built/.
#
#   ./build.sh [output folder]
#
# Needs git, python3, curl or wget, and about 2 GB of space in work/. The same versions always give
# the same bytes.
set -euo pipefail

here=$(cd "$(dirname "$0")" && pwd)
output=$(realpath -m "${1:-$here/built}")
work=$here/work
source "$here/source/versions.sh"

# Fetches one commit into an empty folder and nothing else of the repository's history.
fetch_commit() {
  local repository=$1 commit=$2 folder=$3
  git init --quiet "$folder"
  git -C "$folder" fetch --quiet --depth 1 "$repository" "$commit"
  git -C "$folder" checkout --quiet --force "$commit"
}

if [ ! -d "$work/emsdk/upstream" ]; then
  rm -rf "$work/emsdk"
  fetch_commit "$EMSDK_REPOSITORY" "$EMSDK_COMMIT" "$work/emsdk"
  "$work/emsdk/emsdk" install "$EMSCRIPTEN_VERSION"
  "$work/emsdk/emsdk" activate "$EMSCRIPTEN_VERSION"
fi
source "$work/emsdk/emsdk_env.sh" 2> /dev/null

rm -rf "$work/fairy-stockfish"
fetch_commit "$FAIRY_STOCKFISH_REPOSITORY" "$FAIRY_STOCKFISH_COMMIT" "$work/fairy-stockfish"
for patch in relative-castling castling-rights-at-root single-thread; do
  git -C "$work/fairy-stockfish" apply "$here/source/$patch.patch"
done
cd "$work/fairy-stockfish/src"
cp "$here/source/browser.cpp" .
# As a C++ string, because the engine has no files to read in a browser.
{ echo 'R"ini('; cat "$here/source/deckchess.ini"; echo ')ini"'; } > deckchess.ini.h

# The source mentions the date of the build; this keeps the result the same on every day.
export SOURCE_DATE_EPOCH=0
flags=(-std=c++17 -O3 -flto -fno-exceptions -include iterator
  -DNDEBUG -DIS_64BIT -DUSE_POPCNT -DNNUE_EMBEDDING_OFF)

# browser.cpp takes the place of main.cpp; the others are command line tools and bindings.
find . -name '*.cpp' ! -name main.cpp ! -name benchmark.cpp ! -name ffishjs.cpp ! -name pyffish.cpp \
  | LC_ALL=C sort > sources.txt
xargs -P "$(nproc)" -I{} em++ "${flags[@]}" -c {} -o {}.o < sources.txt

mkdir -p "$output"
sed 's/$/.o/' sources.txt | xargs em++ "${flags[@]}" -o "$output/fairy-stockfish.js" \
  -sENVIRONMENT=worker -sMODULARIZE -sEXPORT_ES6 -sEXPORT_NAME=createFairyStockfish \
  -sEXPORTED_RUNTIME_METHODS=ccall -sFILESYSTEM=0 \
  -sASYNCIFY -sASYNCIFY_STACK_SIZE=1MB -sSTACK_SIZE=4MB \
  -sINITIAL_MEMORY=64MB -sALLOW_MEMORY_GROWTH
ls -l "$output"
