# Deploy

The build in `dist/` is a static site, so any web server can host it.

The files in `deploy/` run it on an Ubuntu server with [Caddy](https://caddyserver.com): a small Node server on `127.0.0.1:4180` as a sandboxed systemd service, and a timer that rebuilds it within a couple of minutes of a push to `main`. Change the domain and repository at the top of `deploy/install.sh` and in `deploy/Caddyfile`, then on the server:

```bash
curl -fsSLO https://raw.githubusercontent.com/asumaio/PixelStudio/main/deploy/install.sh
sudo bash install.sh
```

Follow updates with `journalctl -u pixelstudio-update`. A push never changes the update script or the systemd units installed on the server; run `install.sh` again for that.

The community vote needs nothing else: see [Community vote](vote.md).
