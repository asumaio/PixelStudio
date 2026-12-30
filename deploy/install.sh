#!/bin/bash
# First installation on the server: sudo bash install.sh
# Safe to run again. Needs git, Node, npm and Caddy, with "import sites/*.caddy" in the Caddyfile.
set -euo pipefail

REPO=https://github.com/asumaio/PixelStudio.git
DOMAIN=studio.asuma.site
APP=/opt/pixelstudio

[ "$(id -u)" = 0 ] || { echo "Run with sudo." >&2; exit 1; }

cd / # the app user cannot read the home folder this may be run from

id pixelstudio >/dev/null 2>&1 ||
  useradd --system --create-home --home-dir /var/lib/pixelstudio --shell /usr/sbin/nologin pixelstudio
install -d -o pixelstudio -g pixelstudio -m 755 "$APP"
[ -d "$APP/.git" ] || runuser -u pixelstudio -- git clone --quiet "$REPO" "$APP"

install -m 755 "$APP/deploy/update.sh" /usr/local/sbin/pixelstudio-update
for unit in pixelstudio.service pixelstudio-update.service pixelstudio-update.timer; do
  install -m 644 "$APP/deploy/$unit" "/etc/systemd/system/$unit"
done
systemctl daemon-reload

/usr/local/sbin/pixelstudio-update
systemctl enable --now pixelstudio.service pixelstudio-update.timer
systemctl restart pixelstudio.service # a service already running keeps its old settings

install -m 644 "$APP/deploy/Caddyfile" "/etc/caddy/sites/$DOMAIN.caddy"
caddy validate --config /etc/caddy/Caddyfile
systemctl reload caddy

sleep 2
curl --fail --silent --show-error --output /dev/null http://127.0.0.1:4180/
echo "Installed. The app answers on 127.0.0.1:4180; check https://$DOMAIN"
