#!/bin/sh
# Edit the readable files in src/, then run ./build.sh to regenerate the minified files the site loads.
set -e
cd "$(dirname "$0")"
npx --yes esbuild@0.25 src/style.css --minify --outfile=style.min.css
npx --yes esbuild@0.25 src/site.js --minify --outfile=site.min.js
npx --yes esbuild@0.25 src/smiley.js --minify --outfile=smiley.min.js
