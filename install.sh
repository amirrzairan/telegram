#!/usr/bin/env bash
# Short-root convenience wrapper: installs Teligram Suite from this checkout.
# For the remote one-liner, use:
#   curl -fsSL https://raw.githubusercontent.com/amirrzairan/telegram/main/scripts/install.sh | sudo bash
exec bash "$(cd "$(dirname "$0")" && pwd)/scripts/install.sh" "$@"
