#!/usr/bin/env bash
# Build PinSnap and install it to /Applications, signed with a stable local certificate.
# Ad-hoc signatures change on every build, which makes macOS revoke Screen Recording access.
# The certificate lives in its own keychain; nothing is added to the system trust store.
set -euo pipefail
cd "$(dirname "$0")/.."
export PATH="$HOME/.cargo/bin:$PATH"

NAME="PinSnap Local Signing"
DIR="$HOME/.config/pinsnap-signing"
KEYCHAIN="$HOME/Library/Keychains/pinsnap-signing.keychain-db"
APP="/Applications/PinSnap.app"
BUILT="src-tauri/target/release/bundle/macos/PinSnap.app"

if [[ ! -f "$KEYCHAIN" ]]; then
  echo "Creating local signing certificate..."
  umask 077
  mkdir -p "$DIR"
  /usr/bin/openssl rand -hex 24 > "$DIR/password"
  PASS="$(cat "$DIR/password")"
  TMP="$(mktemp -d)"
  trap 'rm -rf "$TMP"' EXIT
  cat > "$TMP/cert.cnf" <<CNF
[req]
distinguished_name = dn
x509_extensions = ext
prompt = no
[dn]
CN = $NAME
[ext]
basicConstraints = critical,CA:false
keyUsage = critical,digitalSignature
extendedKeyUsage = critical,codeSigning
CNF
  # System LibreSSL writes a PKCS#12 format that `security import` accepts.
  /usr/bin/openssl req -x509 -newkey rsa:2048 -nodes -days 3650 -config "$TMP/cert.cnf" \
    -keyout "$TMP/key.pem" -out "$TMP/cert.pem" 2>/dev/null
  /usr/bin/openssl pkcs12 -export -inkey "$TMP/key.pem" -in "$TMP/cert.pem" \
    -out "$TMP/cert.p12" -passout "file:$DIR/password"
  security create-keychain -p "$PASS" "$KEYCHAIN"
  security import "$TMP/cert.p12" -k "$KEYCHAIN" -P "$PASS" -T /usr/bin/codesign
  security unlock-keychain -p "$PASS" "$KEYCHAIN"
  security set-key-partition-list -S apple-tool:,apple: -s -k "$PASS" "$KEYCHAIN" >/dev/null
fi

# codesign only finds identities in keychains on the search list.
if ! security list-keychains -d user | grep -q pinsnap-signing; then
  CURRENT=()
  while IFS= read -r k; do CURRENT+=("$k"); done < <(security list-keychains -d user | sed 's/^ *"//; s/"$//')
  security list-keychains -d user -s "${CURRENT[@]}" "$KEYCHAIN"
fi
security unlock-keychain -p "$(cat "$DIR/password")" "$KEYCHAIN"
IDENTITY="$(security find-identity -p codesigning "$KEYCHAIN" | awk '/PinSnap Local Signing/ {print $2; exit}')"
[[ -n "$IDENTITY" ]] || { echo "Signing identity not found" >&2; exit 1; }

pnpm tauri build --bundles app

xattr -cr "$BUILT"
codesign --force --sign "$IDENTITY" "$BUILT/Contents/Resources/bin/pinsnap-ocr"
codesign --force --sign "$IDENTITY" "$BUILT"
codesign --verify --deep --strict "$BUILT"
if codesign -d -r- "$BUILT" 2>&1 | grep -q cdhash; then
  echo "Signature is still tied to the binary hash; not installing" >&2
  exit 1
fi

pkill -f "$APP/Contents/MacOS/" 2>/dev/null || true
sleep 1
rm -rf "$APP"
ditto "$BUILT" "$APP"
open "$APP"
codesign -d -r- "$APP" 2>&1 | tail -1
