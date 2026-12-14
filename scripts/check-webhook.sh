#!/usr/bin/env bash
# Read-only diagnostic. Does not display bot tokens, .env, or webhook secrets.
set -uo pipefail
DOMAIN="${1:-insta.amirrezasalehi.ir}"
BASE_PATH="${2:-/telegram}"
PORT="${3:-3000}"
SERVICE_NAME="${SERVICE_NAME:-teligram-suite}"
[[ "$DOMAIN" =~ ^[A-Za-z0-9.-]+$ ]] || { echo 'Invalid domain' >&2; exit 2; }
[[ "$BASE_PATH" =~ ^/[A-Za-z0-9_-]+(/[A-Za-z0-9_-]+)*$ ]] || { echo 'Invalid base path' >&2; exit 2; }
[[ "$PORT" =~ ^[0-9]+$ ]] && [ "$PORT" -ge 1 ] && [ "$PORT" -le 65535 ] || { echo 'Invalid port' >&2; exit 2; }
command -v curl >/dev/null && command -v node >/dev/null || { echo 'curl and node are required' >&2; exit 2; }
tmp="$(mktemp)" || exit 2
trap 'rm -f "$tmp"' EXIT
failed=0
check() {
  local label="$1" url="$2" code
  : > "$tmp"
  code="$(curl --noproxy '*' --silent --show-error --connect-timeout 5 --max-time 12 -o "$tmp" -w '%{http_code}' "$url" 2>/dev/null)" || code=000
  if [ "$code" = 200 ] && node -e 'try { const d = JSON.parse(require("node:fs").readFileSync(process.argv[1], "utf8")); process.exit(d.ok === true && d.base_path === process.argv[2] ? 0 : 1); } catch { process.exit(1); }' "$tmp" "$BASE_PATH"; then
    printf '✔ %s: HTTP 200, application health and base path verified\n' "$label"
  else
    printf '✖ %s: HTTP %s (or unexpected health response)\n' "$label" "$code"
    failed=1
  fi
}
if command -v systemctl >/dev/null; then
  if systemctl is-active --quiet "$SERVICE_NAME"; then echo "✔ Service $SERVICE_NAME: active"; else echo "✖ Service $SERVICE_NAME: not active or unavailable"; failed=1; fi
fi
check 'Local application' "http://127.0.0.1:${PORT}${BASE_PATH}/api/health"
check 'Public HTTPS' "https://${DOMAIN}${BASE_PATH}/api/health"
if [ "$failed" -ne 0 ]; then
  cat <<'HELP'
Check service logs, PORT and BASE_PATH first if local health fails.
If local succeeds but HTTPS fails, inspect the active HTTPS proxy and TLS/DNS.
Never post bot tokens, webhook secrets, .env contents, or private keys.
See docs/https-webhook-fa.md for next steps.
HELP
  exit 1
fi
cat <<'HELP'
Local and public health checks passed from this server. This does not prove
Telegram can reach the webhook: check the bot's delivery status in the panel.
HELP
