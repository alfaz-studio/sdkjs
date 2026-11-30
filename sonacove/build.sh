#!/bin/bash
# Concatenate the slide editor with ONLYOFFICE's build.py, then compile both chunks with Closure (ADVANCED), as the
# shipped sdk-all-min.js / sdk-all.js. Needs python3, java and `npm i google-closure-compiler-java` in sonacove/cc.
# usage: sonacove/build.sh <out dir>
set -e
ROOT=$(cd "$(dirname "$0")/.." && pwd); OUT=${1:-$ROOT/sonacove/out}; mkdir -p "$OUT"
cd "$ROOT" && PRODUCT_VERSION=10.0.0 BUILD_NUMBER=169 python3 build/build.py --product slide | tail -1
EXT=""; for e in $(python3 -c "import json;print(' '.join(json.load(open('configs/externs.json'))['externs']))"); do EXT="$EXT --externs $e"; done
java -Xmx10g -jar sonacove/cc/node_modules/google-closure-compiler-java/compiler.jar --compilation_level ADVANCED \
  --warning_level QUIET --language_in ECMASCRIPT_2020 --language_out ECMASCRIPT_2020 --jscomp_off=checkVars \
  --jscomp_off=undefinedVars --rewrite_polyfills=false $EXT \
  --js deploy/sdkjs/slide/sdk-all-min.js --chunk sdk-all-min:1 \
  --js deploy/sdkjs/slide/sdk-all.js --chunk sdk-all:1:sdk-all-min --chunk_output_path_prefix "$OUT/"
ls -la "$OUT"
