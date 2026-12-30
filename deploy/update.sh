#!/bin/bash
# Rebuilds Pixel Studio when the main branch has a new commit.
# install.sh copies this to /usr/local/sbin, so a push cannot change what runs as root:
# everything that comes from the repository runs as the unprivileged "pixelstudio" user.
set -euo pipefail

APP=/opt/pixelstudio
as_app() { runuser -u pixelstudio -- env HOME=/var/lib/pixelstudio "$@"; }

cd "$APP"
as_app git fetch --quiet origin main
new=$(as_app git rev-parse origin/main)
if [ -f .deployed ] && [ "$(cat .deployed)" = "$new" ]; then
  exit 0
fi

echo "Deploying $new"
as_app git reset --quiet --hard "$new"
as_app npm ci --no-audit --no-fund
# build aside and swap, so a failed build leaves the current site in place
as_app npm run build -- --outDir dist.new
as_app rm -rf dist.old
if [ -d dist ]; then as_app mv dist dist.old; fi
as_app mv dist.new dist
systemctl try-restart pixelstudio.service
echo "$new" | as_app tee .deployed >/dev/null
