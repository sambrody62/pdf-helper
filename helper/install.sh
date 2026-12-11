#!/usr/bin/env bash
# One-time setup of the PDF Helper AI helper on a Chromebook (Linux / Debian).
#
#   bash install.sh [APP_ADDRESS]
#
# APP_ADDRESS is where PDF Helper is opened from, e.g. https://sambrody62.github.io
# Run it from the folder that holds server.mjs, fill.mjs and codex.mjs, or set
# PDF_HELPER_SOURCE to a web address those three files can be downloaded from.
set -euo pipefail

APP_ADDRESS="${1:-${PDF_HELPER_ORIGINS:-}}"
if [[ ! "$APP_ADDRESS" =~ ^https?://[^/,[:space:]]+ ]] || [[ "$APP_ADDRESS" == *your-pdf-helper-address* ]]; then
  echo "Ask the person who set this up for the PDF Helper web address, then run this again." >&2
  exit 1
fi
APP_ORIGIN="${BASH_REMATCH[0]}"
MODEL="${PDF_HELPER_MODEL:-gpt-6.2-sol}"
DEST="$HOME/.local/share/pdf-helper"
HERE="$(cd "$(dirname "${BASH_SOURCE[0]:-$0}")" && pwd)"
FILES=(server.mjs fill.mjs codex.mjs)

say() { printf '\n\033[1;34m==> %s\033[0m\n' "$*"; }

say "Step 1 of 5: Node"
if ! command -v node >/dev/null 2>&1; then
  sudo apt-get update
  sudo apt-get install -y nodejs npm
fi
node --version

say "Step 2 of 5: codex"
mkdir -p "$HOME/.local/bin"
export PATH="$HOME/.local/bin:$PATH"
if ! command -v codex >/dev/null 2>&1; then
  npm config set prefix "$HOME/.local"
  npm i -g @openai/codex
fi
codex --version

say "Step 3 of 5: copy the helper"
mkdir -p "$DEST"
for f in "${FILES[@]}"; do
  if [ -f "$HERE/$f" ]; then
    cp "$HERE/$f" "$DEST/$f"
  elif [ -n "${PDF_HELPER_SOURCE:-}" ]; then
    curl -fsSL "${PDF_HELPER_SOURCE%/}/$f" -o "$DEST/$f"
  else
    echo "Can't find $f. Run this from the helper folder or set PDF_HELPER_SOURCE." >&2
    exit 1
  fi
done

say "Step 4 of 5: sign in to ChatGPT"
if codex login status >/dev/null 2>&1; then
  echo "Already signed in."
else
  echo "A sign-in page will open. Sign in with your ChatGPT account, then come back here."
  codex login || codex login --device-auth
fi

say "Step 5 of 5: start the helper by itself"
UNIT_DIR="$HOME/.config/systemd/user"
mkdir -p "$UNIT_DIR"
cat > "$UNIT_DIR/pdf-helper.service" <<EOF
[Unit]
Description=PDF Helper AI helper

[Service]
WorkingDirectory=$DEST
ExecStart=$(command -v node) $DEST/server.mjs
Environment=PATH=$HOME/.local/bin:/usr/local/bin:/usr/bin:/bin
Environment=PDF_HELPER_MODEL=$MODEL
Environment=PDF_HELPER_ORIGINS=$APP_ADDRESS
Environment=CODEX_BIN=$(command -v codex)
Restart=on-failure

[Install]
WantedBy=default.target
EOF
systemctl --user daemon-reload
systemctl --user enable --now pdf-helper.service
loginctl enable-linger "$USER" 2>/dev/null || true

sleep 1
# Ask the way PDF Helper will, so a wrong address shows up here, not later.
if curl -fsS -H "Origin: $APP_ORIGIN" http://127.0.0.1:4317/health >/dev/null; then
  say "All done. Open PDF Helper and look for the \"Fill with AI\" button."
else
  echo "The helper didn't start, or it won't answer $APP_ORIGIN." >&2
  echo "Send the words from this command to whoever set this up: systemctl --user status pdf-helper" >&2
  exit 1
fi
