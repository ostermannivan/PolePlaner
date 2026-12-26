#!/bin/sh
# Baut die Dateien im Ordner figuren3d neu: ./alles.sh <Ziel>
set -e
node opt.mjs > /dev/null; node backen.mjs
npx esbuild src/spieler.js --bundle --minify --format=esm --target=safari15 --outfile="$1/figur3d.js" --log-level=error
cp modell/aus/koerper.bin modell/aus/bewegung.bin "$1/"
node vorschau.mjs "$1"
