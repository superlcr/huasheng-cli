#!/usr/bin/env sh
# The hs installer. Usage:
#   curl -fsSL https://raw.githubusercontent.com/superlcr/huasheng-cli/main/install.sh | sh
#
# Everything hs installs lives in ~/.hs (or $HS_HOME): the binary is ~/.hs/bin/hs, and
# ~/.local/bin/hs is a symlink to it so the usual user PATH finds it. An existing
# ~/.local/bin/hs that is not that symlink is moved to ~/.hs/backups/hs.<timestamp> first.
# Shell profiles are never edited; if ~/.local/bin is not on PATH, the script says so.
#
# Overrides (private mirror / testing):
#   HS_BASE_URL     where to download from, default the latest GitHub release
#   HS_HOME         hs's home directory (absolute path), default ~/.hs
#   HS_INSTALL_DIR  put the binary in this directory instead of $HS_HOME/bin. The directory is
#                   then yours to put on PATH: no ~/.local/bin symlink is created or changed.
#
# sh, not bash: some minimal Linux images have no bash, and this is the very first
# thing anyone runs. Being fussy here just turns people away.
set -eu

REPO="${HS_REPO:-superlcr/huasheng-cli}"
BASE_URL="${HS_BASE_URL:-https://github.com/$REPO/releases/latest/download}"
ROOT="${HS_HOME:-$HOME/.hs}"

die() { echo "Error: $*" >&2; exit 1; }

case "$ROOT" in /*) ;; *) die "HS_HOME must be an absolute path." ;; esac
if [ -n "${HS_INSTALL_DIR:-}" ]; then
  INSTALL_DIR="$HS_INSTALL_DIR"; LINK=""
else
  INSTALL_DIR="$ROOT/bin"; LINK="$HOME/.local/bin/hs"
fi
# Refuse before downloading anything: a directory in the way is not ours to move.
if [ -n "$LINK" ] && [ -d "$LINK" ] && [ ! -L "$LINK" ]; then
  die "$LINK is a directory, so the hs command link cannot be created there. Move it away and run this again."
fi

# ---- 1. Identify the platform ----
# musl (Alpine and friends): the Linux build is linked against glibc and will not start there.
# Say so up front instead of installing something that fails with a baffling "not found".
# Not by looking for /lib/ld-musl-*: Debian/Ubuntu can have the musl package installed next to
# glibc, and that file alone would wrongly turn them away. Ask the system's own ldd, and fall back to
# the Alpine marker file when there is no ldd at all.
is_musl() {
  if command -v ldd >/dev/null 2>&1; then
    ldd --version 2>&1 | grep -qi musl && return 0
    return 1
  fi
  [ -e /etc/alpine-release ] && return 0
  return 1
}

OS="$(uname -s)"; ARCH="$(uname -m)"
case "$OS-$ARCH" in
  Darwin-arm64)  PLATFORM="darwin-arm64" ;;
  Darwin-x86_64) PLATFORM="darwin-x64" ;;
  Linux-x86_64|Linux-amd64)
    if is_musl; then
      die "This looks like musl-based Linux (Alpine, for example). The hs Linux build needs glibc 2.31 or later, and the npm package ships the same binary, so it will not run here either.
Use a glibc-based image instead, such as debian:bookworm-slim or ubuntu:24.04."
    fi
    PLATFORM="linux-x64" ;;
  Linux-aarch64|Linux-arm64)
    die "There is no Linux ARM64 build of hs yet (the npm package does not have one either).
Use an x64 machine, or run an x64 container, for example: docker run --platform linux/amd64 ..." ;;
  *) die "There is no build for $OS-$ARCH yet. Builds exist for macOS (Apple Silicon, Intel), Linux x64 and Windows x64: https://github.com/$REPO/releases/latest" ;;
esac
ASSET="hs-$PLATFORM.tar.gz"

# ---- 2. Download ----
# Scratch space is hs's own (~/.hs/tmp), not the system temp directory, and is removed on exit.
mkdir -p "$ROOT/tmp"
TMP="$(mktemp -d "$ROOT/tmp/install.XXXXXX")"
trap 'rm -rf "$TMP"' EXIT
echo "Downloading $ASSET ..."
# A 25MB download with no feedback looks like a hang. curl draws its own progress bar
# (on stderr) when a person is watching; in a log or a pipe it stays quiet as before.
if [ -t 2 ]; then CURL_PROGRESS="-#"; else CURL_PROGRESS="-sS"; fi
curl -fL $CURL_PROGRESS "$BASE_URL/$ASSET" -o "$TMP/$ASSET" || die "Download failed: $BASE_URL/$ASSET"
curl -fsSL "$BASE_URL/SHA256SUMS"  -o "$TMP/SHA256SUMS" || die "Could not download the checksum file"

# ---- 3. Verify (a failure must stop the install) ----
# Not `shasum -c`: the tool is called shasum on macOS and usually sha256sum on Linux, and
# the two disagree about what -c does when a file is missing from the list. Comparing the
# digests ourselves is the one thing that behaves the same everywhere.
if command -v shasum >/dev/null 2>&1; then
  ACTUAL="$(shasum -a 256 "$TMP/$ASSET" | cut -d' ' -f1)"
elif command -v sha256sum >/dev/null 2>&1; then
  ACTUAL="$(sha256sum "$TMP/$ASSET" | cut -d' ' -f1)"
else
  die "Neither shasum nor sha256sum is available, so the download cannot be verified. Stopping."
fi
# If the hashing tool fails quietly (a permissions problem, a truncated file), ACTUAL ends
# up empty. Without this guard we would fall into the mismatch branch below and print
# "expected X / actual (nothing)" — which reads like the download was tampered with, when
# in fact the digest simply could not be computed locally.
[ -n "$ACTUAL" ] || die "The checksum tool produced no output, so the download cannot be verified. Stopping."
EXPECTED="$(grep " $ASSET\$" "$TMP/SHA256SUMS" | cut -d' ' -f1)"
[ -n "$EXPECTED" ] || die "$ASSET is not listed in SHA256SUMS"
if [ "$ACTUAL" != "$EXPECTED" ]; then
  die "Checksum mismatch: what was downloaded is not what was published.
  expected $EXPECTED
  actual   $ACTUAL
Usually the download was incomplete, or this is not the official source.
Stopping. Nothing has been installed."
fi

# ---- 4. Install ----
# Not a plain `mv "$TMP/hs" "$INSTALL_DIR/hs"`: with HS_INSTALL_DIR the destination can sit on
# another filesystem than $TMP (a mounted volume, /usr/local). Across filesystems `mv`
# degrades into "copy, then unlink the source", which is not atomic. Interrupt that copy
# (Ctrl-C, a full disk) and you are left with a half-written executable sitting on the PATH
# — worse than a failed install. `hs upgrade` makes it likelier still, because the target
# file is being executed while it is overwritten.
# So: copy to a temporary name *inside the destination directory*, then rename within that
# same directory. A same-directory rename is atomic on every filesystem, and a failed copy
# never touches the name `hs`.
mkdir -p "$INSTALL_DIR"
tar -xzf "$TMP/$ASSET" -C "$TMP"
chmod +x "$TMP/hs"
STAGE_FILE="$INSTALL_DIR/.hs.new.$$"
trap 'rm -rf "$TMP"; rm -f "$STAGE_FILE"' EXIT
cp "$TMP/hs" "$STAGE_FILE"
mv "$STAGE_FILE" "$INSTALL_DIR/hs"
echo "Installed: $INSTALL_DIR/hs"
"$INSTALL_DIR/hs" --version

# ---- 5. The command link ----
# One user-level symlink on the usual PATH; everything else stays in ~/.hs. Anything already
# there (an older hs binary, someone else's link) is kept in ~/.hs/backups, never deleted.
if [ -n "$LINK" ]; then
  if [ ! -L "$LINK" ] || [ "$(readlink "$LINK")" != "$INSTALL_DIR/hs" ]; then
    mkdir -p "$(dirname "$LINK")"
    if [ -e "$LINK" ] || [ -L "$LINK" ]; then
      mkdir -p "$ROOT/backups"
      BACKUP="$ROOT/backups/hs.$(date +%Y%m%d%H%M%S)"
      if [ -e "$BACKUP" ] || [ -L "$BACKUP" ]; then BACKUP="$BACKUP.$$"; fi
      mv "$LINK" "$BACKUP"
      echo "Moved the previous $LINK to $BACKUP"
    fi
    ln -s "$INSTALL_DIR/hs" "$LINK"
  fi
  echo "Command: $LINK -> $INSTALL_DIR/hs"
  PATH_DIR="$(dirname "$LINK")"
else
  PATH_DIR="$INSTALL_DIR"
fi

# ---- 6. PATH hint ----
case ":$PATH:" in
  *":$PATH_DIR:"*)
     # Another hs earlier on PATH (an old install in /usr/local/bin, say) would still answer to `hs`.
     FOUND="$(command -v hs 2>/dev/null || true)"
     if [ -n "$FOUND" ] && [ "$FOUND" != "$PATH_DIR/hs" ] && [ "$FOUND" != "$INSTALL_DIR/hs" ]; then
       echo ""
       echo "Note: $FOUND comes first on your PATH and is a different hs."
       echo "      Remove it, or put $PATH_DIR before $(dirname "$FOUND") in PATH."
     fi ;;
  *) echo ""
     echo "Note: $PATH_DIR is not on your PATH. Add this line to ~/.zshrc or ~/.bashrc:"
     echo "    export PATH=\"$PATH_DIR:\$PATH\"" ;;
esac
echo ""
# Someone upgrading is usually already signed in — telling them to sign in again is noise.
if [ -f "${HS_CREDENTIALS_FILE:-$ROOT/credentials.json}" ]; then
  echo "Next:  hs --help    (you are still signed in)"
else
  echo "Next:  hs auth login"
fi
# The running copy an AI client started (Claude Desktop, Codex, Claude Code) keeps executing the
# old file — the rename above never touches it. The new version loads when the client restarts.
echo "If an AI client runs hs as an MCP server, restart it to load this version."
