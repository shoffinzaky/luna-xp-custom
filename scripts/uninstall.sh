#!/usr/bin/env bash
# Luna XP Custom - uninstaller.
#
# Removes only paths recorded in the install manifest that still carry this
# project's ownership marker. Optionally restores the settings saved by
# "install.sh --activate".

set -euo pipefail

APPLET_UUID="luna-xp-menu@custom"
OWNER_MARKER=".luna-xp-custom-owned"
STATE_DIR="${XDG_STATE_HOME:-$HOME/.local/state}/luna-xp-custom"
MANIFEST="$STATE_DIR/manifest"
SETTINGS_SNAPSHOT="$STATE_DIR/settings-before-activate.txt"
SETTINGS_APPLIED="$STATE_DIR/settings-after-activate.txt"

ASSUME_YES=0
RESTORE=0
DRY_RUN=0

usage() {
    cat <<EOF
Usage: bash scripts/uninstall.sh [options]

  --restore-settings  Restore theme and panel settings saved by --activate.
  --dry-run           Show what would happen; change nothing.
  -y, --yes           Do not ask for confirmation.
  -h, --help          Show this help.
EOF
}

for arg in "$@"; do
    case "$arg" in
        --restore-settings) RESTORE=1 ;;
        --dry-run) DRY_RUN=1 ;;
        -y|--yes) ASSUME_YES=1 ;;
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
confirm() {
    [ "$ASSUME_YES" -eq 1 ] && return 0
    [ "$DRY_RUN" -eq 1 ] && return 0
    local reply
    read -r -p "$1 [y/N] " reply
    [ "$reply" = "y" ] || [ "$reply" = "Y" ]
}

# Always take the applet off the panels first, so Cinnamon does not try to
# load a removed applet. Other entries are kept as they are.
remove_from_panels() {
    command -v gsettings >/dev/null 2>&1 || return 0
    command -v python3 >/dev/null 2>&1 || { say "python3 not found; remove the applet from the panel by hand."; return 0; }
    local current new_value
    current="$(gsettings get org.cinnamon enabled-applets)"
    new_value="$(python3 - "$APPLET_UUID" "$current" <<'PY'
import ast, sys
uuid, raw = sys.argv[1], sys.argv[2].strip()
if raw.startswith("@as "):
    raw = raw[4:]
entries = ast.literal_eval(raw) if raw else []
kept = [e for e in entries if not (len(e.split(":")) >= 5 and e.split(":")[3] == uuid)]
print("UNCHANGED" if kept == entries else repr(kept))
PY
)"
    if [ "$new_value" != "UNCHANGED" ]; then
        run gsettings set org.cinnamon enabled-applets "$new_value"
        say "Removed $APPLET_UUID from the panel."
    fi
}

restore_settings() {
    if [ ! -f "$SETTINGS_SNAPSHOT" ]; then
        say "No settings snapshot found; nothing to restore."
        return 0
    fi
    # Warn when settings were changed after activation: restoring would undo
    # those later changes too.
    if [ -f "$SETTINGS_APPLIED" ]; then
        local changed=0
        while read -r schema key value; do
            [ "$key" = "enabled-applets" ] && continue
            [ "$key" = "next-applet-id" ] && continue
            if [ "$(gsettings get "$schema" "$key" 2>/dev/null)" != "$value" ]; then
                say "Setting $schema $key changed since activation (now $(gsettings get "$schema" "$key"))."
                changed=1
            fi
        done < "$SETTINGS_APPLIED"
        if [ "$changed" -eq 1 ] && ! confirm "Restore the older snapshot anyway?"; then
            say "Settings left as they are."
            return 0
        fi
    fi
    while read -r schema key value; do
        # Panel layout is not restored wholesale: only our applet is removed
        # (remove_from_panels), so later panel changes survive.
        [ "$key" = "enabled-applets" ] && continue
        [ "$key" = "next-applet-id" ] && continue
        run gsettings set "$schema" "$key" "$value"
    done < "$SETTINGS_SNAPSHOT"
    say "Theme settings restored from $SETTINGS_SNAPSHOT."
}

if [ ! -f "$MANIFEST" ]; then
    say "No install manifest at $MANIFEST; nothing to remove."
    if [ "$RESTORE" -eq 1 ]; then restore_settings; fi
    exit 0
fi

say "These paths will be removed:"
to_remove=()
while IFS= read -r path; do
    [ -n "$path" ] || continue
    if [ -e "$path" ] && [ -f "$path/$OWNER_MARKER" ]; then
        say "  $path"
        to_remove+=("$path")
    elif [ -e "$path" ]; then
        say "  (skipped, no ownership marker) $path"
    fi
done < "$MANIFEST"

if [ "${#to_remove[@]}" -eq 0 ] && [ "$RESTORE" -eq 0 ]; then
    say "Nothing to remove."
    exit 0
fi

confirm "Continue?" || { say "Cancelled."; exit 1; }

remove_from_panels

for path in "${to_remove[@]}"; do
    case "$path" in
        "$HOME"/.themes/*|"$HOME"/.local/share/cinnamon/applets/*) run rm -r -- "$path" ;;
        *) say "Refusing to remove unexpected path: $path" ;;
    esac
done

if [ "$RESTORE" -eq 1 ]; then
    restore_settings
fi

if [ "$DRY_RUN" -eq 0 ]; then
    : > "$MANIFEST"
fi

say ""
say "Done. Backups made by the installer (if any) are in $STATE_DIR/backups/."
say "If the panel has no menu now: right-click the panel > Applets > add \"Menu\"."
