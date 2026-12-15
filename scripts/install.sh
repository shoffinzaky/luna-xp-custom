#!/usr/bin/env bash
# Luna XP Custom - user-level installer.
#
# Installs (without sudo, without network access):
#   ~/.local/share/cinnamon/applets/luna-xp-menu@custom/   (start menu applet)
#   ~/.themes/Luna-XP-Custom/                              (copy of "Windows XP Luna",
#                                                           plus the XP lock screen CSS)
#
# Nothing is activated unless --activate is given. Existing copies are backed
# up first, and everything installed is recorded in
# ${XDG_STATE_HOME:-~/.local/state}/luna-xp-custom/ so uninstall.sh removes
# only what this project installed.

set -euo pipefail

APPLET_UUID="luna-xp-menu@custom"
THEME_SRC_NAME="Windows XP Luna"
THEME_NAME="Luna-XP-Custom"
OWNER_MARKER=".luna-xp-custom-owned"

REPO_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
APPLET_SRC="$REPO_DIR/applets/$APPLET_UUID"
THEME_SRC="$REPO_DIR/$THEME_SRC_NAME"
LOCKSCREEN_CSS="$REPO_DIR/theme-overlay/gtk-3.0/luna-xp-lockscreen.css"

APPLET_DEST="$HOME/.local/share/cinnamon/applets/$APPLET_UUID"
THEME_DEST="$HOME/.themes/$THEME_NAME"
STATE_DIR="${XDG_STATE_HOME:-$HOME/.local/state}/luna-xp-custom"
MANIFEST="$STATE_DIR/manifest"
SETTINGS_SNAPSHOT="$STATE_DIR/settings-before-activate.txt"
SETTINGS_APPLIED="$STATE_DIR/settings-after-activate.txt"

DRY_RUN=0
ACTIVATE=0
INSTALL_THEME=1
INSTALL_APPLET=1
RELOAD=0

usage() {
    cat <<EOF
Usage: bash scripts/install.sh [options]

  --dry-run      Show what would happen; change nothing.
  --activate     Also select the Luna-XP-Custom theme and add the start menu
                 applet to the panel that holds the stock menu (the stock
                 menu is kept; remove it yourself if you want).
  --reload       Ask the running Cinnamon to reload the applet after
                 installing (useful after git pull).
  --no-theme     Install only the applet.
  --no-applet    Install only the theme.
  -h, --help     Show this help.
EOF
}

for arg in "$@"; do
    case "$arg" in
        --dry-run) DRY_RUN=1 ;;
        --activate) ACTIVATE=1 ;;
        --reload) RELOAD=1 ;;
        --no-theme) INSTALL_THEME=0 ;;
        --no-applet) INSTALL_APPLET=0 ;;
        -h|--help) usage; exit 0 ;;
        *) echo "Unknown option: $arg" >&2; usage; exit 2 ;;
    esac
done

say() { printf '%s\n' "$*"; }
run() {
    if [ "$DRY_RUN" -eq 1 ]; then
        printf '[dry-run]'; printf ' %q' "$@"; printf '\n'
    else
        "$@"
    fi
}

if [ "$(id -u)" -eq 0 ]; then
    say "Do not run this installer as root; it installs into your own home directory." >&2
    exit 1
fi

[ "$INSTALL_APPLET" -eq 0 ] || [ -f "$APPLET_SRC/metadata.json" ] || { say "Missing $APPLET_SRC" >&2; exit 1; }
[ "$INSTALL_THEME" -eq 0 ] || [ -d "$THEME_SRC" ] || { say "Missing '$THEME_SRC'" >&2; exit 1; }

TIMESTAMP="$(date +%Y%m%d-%H%M%S)"
BACKUP_DIR="$STATE_DIR/backups/$TIMESTAMP"

run mkdir -p "$STATE_DIR"

# Move an existing destination aside before replacing it.
backup_existing() {
    local dest="$1"
    if [ -e "$dest" ]; then
        if [ ! -f "$dest/$OWNER_MARKER" ]; then
            say "Note: $dest exists and was not installed by this project; backing it up."
        fi
        run mkdir -p "$BACKUP_DIR"
        run mv "$dest" "$BACKUP_DIR/"
        say "Backed up $dest -> $BACKUP_DIR/"
    fi
}

record() {
    local path="$1"
    if [ "$DRY_RUN" -eq 1 ]; then
        say "[dry-run] record $path in $MANIFEST"
        return
    fi
    touch "$MANIFEST"
    grep -qxF "$path" "$MANIFEST" || printf '%s\n' "$path" >> "$MANIFEST"
}

if [ "$INSTALL_APPLET" -eq 1 ]; then
    say "Installing applet to $APPLET_DEST"
    backup_existing "$APPLET_DEST"
    run mkdir -p "$(dirname "$APPLET_DEST")"
    run cp -r "$APPLET_SRC" "$APPLET_DEST"
    run touch "$APPLET_DEST/$OWNER_MARKER"
    record "$APPLET_DEST"
fi

if [ "$INSTALL_THEME" -eq 1 ]; then
    say "Installing theme to $THEME_DEST"
    backup_existing "$THEME_DEST"
    run mkdir -p "$(dirname "$THEME_DEST")"
    run cp -r "$THEME_SRC" "$THEME_DEST"
    if [ "$DRY_RUN" -eq 0 ]; then
        sed -i \
            -e "s/^Name=.*/Name=$THEME_NAME/" \
            -e "s/^GtkTheme=.*/GtkTheme=$THEME_NAME/" \
            -e "s/^MetacityTheme=.*/MetacityTheme=$THEME_NAME/" \
            "$THEME_DEST/index.theme"
    else
        say "[dry-run] rename theme in $THEME_DEST/index.theme to $THEME_NAME"
    fi
    # XP-style lock screen. cinnamon-screensaver (Cinnamon 6.6 and older) only
    # uses theme rules when the theme's own stylesheet contains ".csstage",
    # so the rules are appended to the copied gtk.css files (GTK 3.24 reads
    # gtk-3.20/gtk.css; gtk-3.0/gtk.css is the fallback).
    if [ -f "$LOCKSCREEN_CSS" ]; then
        for css in "$THEME_DEST/gtk-3.20/gtk.css" "$THEME_DEST/gtk-3.0/gtk.css"; do
            if [ "$DRY_RUN" -eq 1 ]; then
                say "[dry-run] append lock screen styles to $css"
            elif [ -f "$css" ]; then
                printf '\n' >> "$css"
                cat "$LOCKSCREEN_CSS" >> "$css"
            fi
        done
    fi
    run touch "$THEME_DEST/$OWNER_MARKER"
    record "$THEME_DEST"
fi

if [ "$RELOAD" -eq 1 ] && [ "$INSTALL_APPLET" -eq 1 ]; then
    if command -v dbus-send >/dev/null 2>&1; then
        run dbus-send --session --dest=org.Cinnamon.LookingGlass --type=method_call \
            /org/Cinnamon/LookingGlass org.Cinnamon.LookingGlass.ReloadExtension \
            "string:$APPLET_UUID" string:APPLET || say "Reload request failed; log out and back in instead."
    else
        say "dbus-send not found; log out and back in to load the new applet code."
    fi
fi

if [ "$ACTIVATE" -eq 1 ]; then
    command -v gsettings >/dev/null 2>&1 || { say "gsettings not found; cannot activate." >&2; exit 1; }
    command -v python3 >/dev/null 2>&1 || { say "python3 not found; cannot activate." >&2; exit 1; }

    snapshot() {
        printf 'org.cinnamon enabled-applets %s\n' "$(gsettings get org.cinnamon enabled-applets)"
        printf 'org.cinnamon next-applet-id %s\n' "$(gsettings get org.cinnamon next-applet-id 2>/dev/null || echo unknown)"
        printf 'org.cinnamon.theme name %s\n' "$(gsettings get org.cinnamon.theme name)"
        printf 'org.cinnamon.desktop.interface gtk-theme %s\n' "$(gsettings get org.cinnamon.desktop.interface gtk-theme)"
        printf 'org.cinnamon.desktop.wm.preferences theme %s\n' "$(gsettings get org.cinnamon.desktop.wm.preferences theme)"
    }

    if [ "$DRY_RUN" -eq 0 ]; then
        if [ ! -f "$SETTINGS_SNAPSHOT" ]; then
            snapshot > "$SETTINGS_SNAPSHOT"
            say "Saved current settings to $SETTINGS_SNAPSHOT"
        else
            say "Keeping the earlier settings snapshot $SETTINGS_SNAPSHOT"
        fi
    else
        say "[dry-run] save current settings to $SETTINGS_SNAPSHOT"
    fi

    if [ "$INSTALL_THEME" -eq 1 ]; then
        run gsettings set org.cinnamon.theme name "$THEME_NAME"
        run gsettings set org.cinnamon.desktop.interface gtk-theme "$THEME_NAME"
        run gsettings set org.cinnamon.desktop.wm.preferences theme "$THEME_NAME"
    fi

    if [ "$INSTALL_APPLET" -eq 1 ]; then
        current="$(gsettings get org.cinnamon enabled-applets)"
        next_id="$(gsettings get org.cinnamon next-applet-id 2>/dev/null | sed 's/^uint32 //' || true)"
        # Add one instance next to the stock menu (or at panel1:left:0),
        # keeping every existing entry, panel position and instance id.
        new_value="$(python3 - "$APPLET_UUID" "$current" "${next_id:-}" <<'PY'
import ast, sys
uuid, raw, next_id = sys.argv[1], sys.argv[2], sys.argv[3]
raw = raw.strip()
if raw.startswith("@as "):
    raw = raw[4:]
entries = ast.literal_eval(raw) if raw else []
def split(e):
    parts = e.split(":")
    return parts
if any(split(e)[3] == uuid for e in entries if len(split(e)) >= 5):
    print("UNCHANGED")
    sys.exit(0)
ids = [int(split(e)[4]) for e in entries if len(split(e)) >= 5 and split(e)[4].isdigit()]
new_id = max(ids + [0]) + 1
if next_id.isdigit():
    new_id = max(new_id, int(next_id))
panel, zone, order = "panel1", "left", 0
for e in entries:
    p = split(e)
    if len(p) >= 5 and p[3] == "menu@cinnamon.org":
        panel, zone, order = p[0], p[1], int(p[2]) if p[2].isdigit() else 0
        break
entries.insert(0, f"{panel}:{zone}:{order}:{uuid}:{new_id}")
print("NEXTID %d" % (new_id + 1))
print(repr(entries))
PY
)"
        if [ "$new_value" = "UNCHANGED" ]; then
            say "Applet already on a panel; enabled-applets left unchanged."
        else
            next_line="$(printf '%s\n' "$new_value" | sed -n '1p')"
            list_line="$(printf '%s\n' "$new_value" | sed -n '2p')"
            run gsettings set org.cinnamon enabled-applets "$list_line"
            if gsettings get org.cinnamon next-applet-id >/dev/null 2>&1; then
                run gsettings set org.cinnamon next-applet-id "${next_line#NEXTID }"
            fi
            say "Added $APPLET_UUID to the panel next to the stock menu."
        fi
    fi

    if [ "$DRY_RUN" -eq 0 ]; then
        snapshot > "$SETTINGS_APPLIED"
    fi
fi

say ""
if [ "$DRY_RUN" -eq 1 ]; then
    say "Dry run finished; nothing was changed."
else
    say "Done."
fi
if [ "$ACTIVATE" -eq 0 ]; then
    cat <<EOF
Next steps (nothing was activated):
  1. System Settings > Themes: choose "$THEME_NAME" for Desktop, Applications
     and Window borders.
  2. Right-click the panel > Applets: find "Luna XP Start Menu", click "+".
  3. Optionally remove the stock "Menu" applet from the panel, and drag the
     new start button to the far left (panel edit mode).
Or run: bash scripts/install.sh --activate
EOF
fi
