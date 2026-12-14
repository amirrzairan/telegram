#!/usr/bin/env bash
# ==============================================================================
#  Optional: Nginx reverse proxy + HTTPS (Let's Encrypt) for Teligram Suite
#
#  Usage:
#    sudo bash scripts/setup-nginx.sh panel.example.com you@example.com
#
#  Requires: a domain's A record pointing to this server.
# ==============================================================================
set -euo pipefail

DOMAIN="${1:-}"
EMAIL="${2:-}"
APP_PORT="${APP_PORT:-3000}"

[ "$(id -u)" -eq 0 ] || { echo "Please run as root (sudo)."; exit 1; }
[ -n "$DOMAIN" ] || { echo "Usage: $0 <domain> <email>"; exit 1; }

log() { printf "\033[1;36m▸ %s\033[0m\n" "$*"; }
export DEBIAN_FRONTEND=noninteractive

log "Installing nginx & certbot..."
apt-get update -qq
apt-get install -y -qq nginx certbot python3-certbot-nginx >/dev/null

log "Writing nginx config for ${DOMAIN}..."
cat > "/etc/nginx/sites-available/teligram-suite" <<CONF
server {
    listen 80;
    server_name ${DOMAIN};

    client_max_body_size 10m;

    location / {
        proxy_pass http://127.0.0.1:${APP_PORT};
        proxy_http_version 1.1;
        proxy_set_header Host \$host;
        proxy_set_header X-Real-IP \$remote_addr;
        proxy_set_header X-Forwarded-For \$proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto \$scheme;
        proxy_set_header Upgrade \$http_upgrade;
        proxy_set_header Connection "upgrade";
        proxy_read_timeout 300s;
    }
}
CONF
ln -sf /etc/nginx/sites-available/teligram-suite /etc/nginx/sites-enabled/teligram-suite
rm -f /etc/nginx/sites-enabled/default
nginx -t
systemctl reload nginx

if [ -n "$EMAIL" ]; then
  log "Requesting Let's Encrypt certificate..."
  certbot --nginx -d "$DOMAIN" --non-interactive --agree-tos -m "$EMAIL" --redirect || {
    echo "⚠ certbot failed — DNS may not be propagated yet. Run manually later:"
    echo "  certbot --nginx -d ${DOMAIN} -m ${EMAIL} --agree-tos --redirect"
  }
fi

cat <<SUMMARY

==================================================================
  ✅  Nginx configured for ${DOMAIN}

  🌐 Admin panel:  https://${DOMAIN}
  Next: open the panel → Settings → set "Public URL" to https://${DOMAIN}
  Then add your bot and click "Set Webhook" (uses https://${DOMAIN}/api/webhook/telegram/<botId>)
==================================================================
SUMMARY
