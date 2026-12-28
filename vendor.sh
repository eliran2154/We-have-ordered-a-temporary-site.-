set -e
mkdir -p public/vendor
cp node_modules/pdf-lib/dist/pdf-lib.min.js node_modules/@e965/xlsx/dist/xlsx.full.min.js public/vendor/
for w in 400 700 800; do
cp node_modules/@fontsource/heebo/files/heebo-hebrew-$w-normal.woff2 public/vendor/$w.woff2
done
cp node_modules/pdf-lib/LICENSE.md public/vendor/pdf-lib-LICENSE.md
cp node_modules/@e965/xlsx/LICENSE public/vendor/xlsx-LICENSE.txt
cp node_modules/@fontsource/heebo/LICENSE public/vendor/heebo-LICENSE.txt
