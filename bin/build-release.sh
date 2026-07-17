#!/usr/bin/env sh
set -eu

root=$(CDPATH= cd -- "$(dirname -- "$0")/.." && pwd)
stamp=$(date +%Y%m%d-%H%M%S)
release_dir="$root/release"
stage=$(mktemp -d /tmp/masterkpis-release.XXXXXX)
archive="$release_dir/vehiclespark-masterkips-online-$stamp.zip"
trap 'rm -rf "$stage"' EXIT HUP INT TERM

cd "$root"
pnpm build

mkdir -p "$release_dir" "$stage/api/storage" "$stage/bin" "$stage/database/migrations"
cp -R "$root/dist/." "$stage/"
cp "$root/api/index.php" "$root/api/bootstrap.php" "$root/api/config.example.php" "$root/api/.htaccess" "$stage/api/"
cp "$root/api/storage/.htaccess" "$stage/api/storage/"
cp "$root/bin/migrate.php" "$root/bin/create-admin.php" "$stage/bin/"
cp "$root/database/schema.sql" "$stage/database/"
cp "$root/database/migrations/"*.sql "$stage/database/migrations/"
cp "$root/DEPLOYMENT.md" "$stage/DEPLOYMENT.md"

cd "$stage"
zip -qr "$archive" .
sha256sum "$archive" > "$archive.sha256"

printf '%s\n' "$archive"
printf '%s\n' "$archive.sha256"
