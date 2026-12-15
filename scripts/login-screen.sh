#!/usr/bin/env bash
# Luna XP Custom - XP-style login screen for Linux Mint's slick-greeter.
#
# This is the ONLY part of the project that needs root, because the login
# screen runs before anyone logs in and reads system-wide files. It is a
# separate, opt-in step:
#
#   sudo bash scripts/login-screen.sh install     # apply the XP login screen
#   sudo bash scripts/login-screen.sh uninstall   # put everything back
#   bash scripts/login-screen.sh status           # show what is installed
#   add --dry-run to install/uninstall to only print what would happen
#
# What install does:
#   /usr/share/luna-xp-custom/{background,logo}.png   (original CC0 artwork)
#   /usr/share/themes/Luna-XP-Custom-Login/           (copy of "Windows XP Luna")
#   /etc/lightdm/slick-greeter.conf                    (only the keys below,
#        in [Greeter]; the original file is backed up first)
#
# It never touches lightdm.conf, PAM, the display manager service or any
# package file. slick-greeter ignores keys it cannot use and falls back to its
# defaults, so a bad value cannot stop you from logging in; uninstall restores
# the saved slick-greeter.conf exactly.

set -euo pipefail

THEME_SRC_NAME="Windows XP Luna"
GREETER_THEME="Luna-XP-Custom-Login"
OWNER_MARKER=".luna-xp-custom-owned"

REPO_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
THEME_SRC="$REPO_DIR/$THEME_SRC_NAME"
ART_SRC="$REPO_DIR/login-screen"

SHARE_DIR="/usr/share/luna-xp-custom"
THEME_DEST="/usr/share/themes/$GREETER_THEME"
CONF="/etc/lightdm/slick-greeter.conf"
CONF_BACKUP="$CONF.luna-xp-backup"
CONF_ABSENT="/etc/lightdm/.slick-greeter.conf.luna-xp-absent"

# Keys written to [Greeter] (names from slick-greeter's gschema).
GREETER_KEYS=(
    "background=$SHARE_DIR/background.png"
    "background-color=#5A7EDC"
    "draw-user-backgrounds=false"
    "draw-grid=false"
    "logo=$SHARE_DIR/logo.png"
    "theme-name=$GREETER_THEME"
    "content-align=right"
)

DRY_RUN=0
ACTION=""

usage() {
    cat <<EOF
Usage:
  sudo bash scripts/login-screen.sh install [--dry-run]
  sudo bash scripts/login-screen.sh uninstall [--dry-run]
  bash scripts/login-screen.sh status
EOF
}

for arg in "$@"; do
    case "$arg" in
        install|uninstall|status) ACTION="$arg" ;;
        --dry-run) DRY_RUN=1 ;;
        -h|--help) usage; exit 0 ;;
        *) echo "Unknown option: $arg" >&2; usage; exit 2 ;;
    esac
done
[ -n "$ACTION" ] || { usage; exit 2; }

say() { printf '%s\n' "$*"; }
run() {
    if [ "$DRY_RUN" -eq 1 ]; then
        printf '[dry-run]'; printf ' %q' "$@"; printf '\n'
    else
        "$@"
    fi
}

have_slick_greeter() {
    [ -x /usr/sbin/slick-greeter ] || command -v slick-greeter >/dev/null 2>&1
}

status() {
    if have_slick_greeter; then
        say "slick-greeter:      found"
    else
        say "slick-greeter:      NOT found (this script only supports slick-greeter)"
    fi
    if [ -f "$SHARE_DIR/$OWNER_MARKER" ]; then say "artwork:            installed ($SHARE_DIR)"; else say "artwork:            not installed"; fi
    if [ -f "$THEME_DEST/$OWNER_MARKER" ]; then say "greeter theme:      installed ($THEME_DEST)"; else say "greeter theme:      not installed"; fi
    if [ -f "$CONF_BACKUP" ]; then
        say "original config:    backed up at $CONF_BACKUP"
    elif [ -f "$CONF_ABSENT" ]; then
        say "original config:    there was no $CONF before install"
    else
        say "original config:    no backup (XP login screen not applied)"
    fi
    if [ -f "$CONF" ]; then
        say "--- $CONF"
        cat "$CONF"
    fi
}

require_root() {
    if [ "$DRY_RUN" -eq 0 ] && [ "$(id -u)" -ne 0 ]; then
        say "This step changes the system login screen and must be run with sudo:" >&2
        say "  sudo bash scripts/login-screen.sh $ACTION" >&2
        exit 1
    fi
}

# Set our keys inside [Greeter] of $CONF, keeping every other line as it is.
write_conf() {
    local tmp
    tmp="$(mktemp)"
    python3 - "$CONF" "$tmp" "${GREETER_KEYS[@]}" <<'PY'
import os, sys
src, dst, pairs = sys.argv[1], sys.argv[2], sys.argv[3:]
wanted = dict(p.split("=", 1) for p in pairs)
lines = open(src, encoding="utf-8").read().splitlines() if os.path.exists(src) else []
out, in_greeter, seen_greeter, done = [], False, False, set()

def flush():
    # insert missing keys at the end of [Greeter], before any blank lines
    at = len(out)
    while at > 0 and not out[at - 1].strip():
        at -= 1
    for k, v in wanted.items():
        if k not in done:
            out.insert(at, f"{k}={v}")
            at += 1
            done.add(k)

for line in lines:
    s = line.strip()
    if s.startswith("[") and s.endswith("]"):
        if in_greeter:
            flush()
        in_greeter = (s == "[Greeter]")
        seen_greeter = seen_greeter or in_greeter
        out.append(line)
        continue
    if in_greeter and "=" in s and not s.startswith("#"):
        key = s.split("=", 1)[0].strip()
        if key in wanted:
            if key not in done:
                out.append(f"{key}={wanted[key]}")
                done.add(key)
            continue
    out.append(line)
if in_greeter:
    flush()
if not seen_greeter:
    if out and out[-1].strip():
        out.append("")
    out.append("[Greeter]")
    flush()
open(dst, "w", encoding="utf-8").write("\n".join(out) + "\n")
PY
    install -m 0644 "$tmp" "$CONF"
    rm -f "$tmp"
}

do_install() {
    require_root
    have_slick_greeter || {
        say "slick-greeter was not found. Linux Mint uses it by default; if you switched" >&2
        say "to another login screen (LightDM GTK greeter, GDM, SDDM) this script does not apply." >&2
        exit 1
    }
    [ -d "$THEME_SRC" ] || { say "Missing '$THEME_SRC'" >&2; exit 1; }
    [ -f "$ART_SRC/background.png" ] && [ -f "$ART_SRC/logo.png" ] || { say "Missing artwork in $ART_SRC" >&2; exit 1; }
    command -v python3 >/dev/null 2>&1 || { say "python3 is required" >&2; exit 1; }
    [ -d /etc/lightdm ] || { say "/etc/lightdm does not exist" >&2; exit 1; }

    if [ -e "$THEME_DEST" ] && [ ! -f "$THEME_DEST/$OWNER_MARKER" ]; then
        say "$THEME_DEST exists and was not installed by this project; not touching it." >&2
        exit 1
    fi
    if [ -e "$SHARE_DIR" ] && [ ! -f "$SHARE_DIR/$OWNER_MARKER" ]; then
        say "$SHARE_DIR exists and was not installed by this project; not touching it." >&2
        exit 1
    fi

    say "Installing artwork to $SHARE_DIR"
    run mkdir -p "$SHARE_DIR"
    run install -m 0644 "$ART_SRC/background.png" "$ART_SRC/logo.png" "$SHARE_DIR/"
    run touch "$SHARE_DIR/$OWNER_MARKER"

    say "Installing greeter theme to $THEME_DEST"
    run rm -rf "$THEME_DEST"
    run cp -r "$THEME_SRC" "$THEME_DEST"
    if [ "$DRY_RUN" -eq 0 ]; then
        sed -i \
            -e "s/^Name=.*/Name=$GREETER_THEME/" \
            -e "s/^GtkTheme=.*/GtkTheme=$GREETER_THEME/" \
            -e "s/^MetacityTheme=.*/MetacityTheme=$GREETER_THEME/" \
            "$THEME_DEST/index.theme"
        chmod -R u+rwX,go+rX,go-w "$THEME_DEST"
    else
        say "[dry-run] rename theme in $THEME_DEST/index.theme to $GREETER_THEME"
    fi
    run touch "$THEME_DEST/$OWNER_MARKER"

    # Back up the original configuration once; a re-install keeps the first backup.
    if [ -f "$CONF_BACKUP" ] || [ -f "$CONF_ABSENT" ]; then
        say "Original $CONF was already saved by an earlier install."
    elif [ -f "$CONF" ]; then
        say "Backing up $CONF -> $CONF_BACKUP"
        run cp -p "$CONF" "$CONF_BACKUP"
    else
        say "No $CONF yet; uninstall will remove the one created now."
        run touch "$CONF_ABSENT"
    fi

    say "Writing XP settings to $CONF [Greeter]:"
    printf '  %s\n' "${GREETER_KEYS[@]}"
    if [ "$DRY_RUN" -eq 0 ]; then
        write_conf
    fi

    cat <<EOF

Done. The new login screen appears the next time it is shown:
  - log out (Menu > Log Out), or
  - restart the computer.
Your open session is not affected. To undo:
  sudo bash scripts/login-screen.sh uninstall
EOF
}

do_uninstall() {
    require_root
    if [ -f "$CONF_BACKUP" ]; then
        say "Restoring $CONF from $CONF_BACKUP"
        run mv -f "$CONF_BACKUP" "$CONF"
    elif [ -f "$CONF_ABSENT" ]; then
        say "Removing $CONF (it did not exist before install)"
        run rm -f "$CONF"
        run rm -f "$CONF_ABSENT"
    else
        say "No saved configuration found; $CONF left as it is."
    fi
    if [ -f "$THEME_DEST/$OWNER_MARKER" ]; then
        say "Removing $THEME_DEST"
        run rm -rf "$THEME_DEST"
    fi
    if [ -f "$SHARE_DIR/$OWNER_MARKER" ]; then
        say "Removing $SHARE_DIR"
        run rm -rf "$SHARE_DIR"
    fi
    say "Done. The previous login screen returns at the next log out or restart."
}

case "$ACTION" in
    install) do_install ;;
    uninstall) do_uninstall ;;
    status) status ;;
esac
