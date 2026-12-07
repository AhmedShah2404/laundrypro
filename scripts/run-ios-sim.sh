#!/usr/bin/env bash
# Boots the iOS Simulator if needed, then runs: npx expo run:ios
set -euo pipefail
cd "$(dirname "$0")/.."

echo "Loomi Laundry — iOS Simulator"
echo "• First native build often takes 10–25 minutes (Pods + Xcode). The app opens after “Build Succeeded”."
echo "• If Metro is already running on :8081, it will be reused (--no-bundler) instead of killing it."
echo ""

METRO_STATUS="${EXPO_METRO_STATUS_URL:-http://127.0.0.1:8081/status}"
NO_BUNDLER=()
if curl -sf "$METRO_STATUS" | grep -q "packager-status:running"; then
  echo "Detected Metro on 8081 — skipping port kill; using --no-bundler."
  NO_BUNDLER=(--no-bundler)
else
  echo "No Metro on 8081 — freeing 8081/8082 for bundler…"
  for p in 8081 8082; do
    lsof -ti tcp:"$p" 2>/dev/null | while read -r pid; do kill -9 "$pid" 2>/dev/null || true; done || true
  done
fi

if ! xcrun simctl list devices booted 2>/dev/null | grep -q "(Booted)"; then
  echo "No simulator booted — opening Simulator.app…"
  open -a Simulator
  for _ in $(seq 1 25); do
    if xcrun simctl list devices booted 2>/dev/null | grep -q "(Booted)"; then
      break
    fi
    sleep 1
  done
fi
# If UI did not auto-boot a device, boot a default iPhone runtime (name is stable on Xcode 16+).
if ! xcrun simctl list devices booted 2>/dev/null | grep -q "(Booted)"; then
  echo "Booting default iPhone simulator…"
  xcrun simctl boot "iPhone 16e" 2>/dev/null || xcrun simctl boot "iPhone 17" 2>/dev/null || true
  for _ in $(seq 1 30); do
    xcrun simctl list devices booted 2>/dev/null | grep -q "(Booted)" && break
    sleep 1
  done
fi

export CI=false
export REACT_NATIVE_PACKAGER_HOSTNAME=127.0.0.1

exec npx expo run:ios --port 8081 "${NO_BUNDLER[@]:-}"
