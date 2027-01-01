#!/bin/sh
# Run in MyBlogSource. Optional argument: path to the MoePCB web project.
set -eu
cd "$(dirname "$0")/.."
web=${1:-../Hardware-Misc/MoePCB_DAPLink/web}
(cd "$web" && npm run build)
src=$web/dist
for f in index.html sw.js app.webmanifest Cirno.glb Reimu.glb slots/effects.wasm slots/reimu.wasm; do
    test -s "$src/$f" || { echo "Incomplete build: $f" >&2; exit 1; }
done
# Only this generated subtree is managed. Reject unexpected build contents.
if find "$src" -type l -o -type f ! -regex '.*\.\(js\|html\|wasm\|webmanifest\|svg\|png\|glb\|webp\|css\|txt\)' | grep -q .; then
    echo 'Unexpected build asset' >&2
    exit 1
fi
rsync -rt --delete-excluded --exclude=/index.html "$src/" static/moepcb/
diff -qr -x index.html "$src" static/moepcb
