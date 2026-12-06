#!/bin/sh
# Bundles src/ into www/app.js with the version from android/app/build.gradle written in,
# so a plain copy of www/ (the website) shows the right version too.
set -e
cd "$(dirname "$0")/.."
V=$(sed -nE "s/.*versionName '([^']+)'.*/\1/p" android/app/build.gradle)
npx esbuild src/app.js --bundle --minify --format=iife --define:__APP_VERSION__="\"$V\"" --outfile=www/app.js
echo "bundled version $V"
