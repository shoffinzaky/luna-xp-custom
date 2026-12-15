#!/usr/bin/env bash
# Luna XP Custom - diagnostics. Read-only: prints information, changes nothing.

APPLET_UUID="luna-xp-menu@custom"
THEME_NAME="Luna-XP-Custom"
APPLET_DEST="$HOME/.local/share/cinnamon/applets/$APPLET_UUID"
THEME_DEST="$HOME/.themes/$THEME_NAME"
STATE_DIR="${XDG_STATE_HOME:-$HOME/.local/state}/luna-xp-custom"

section() { printf '\n== %s ==\n' "$1"; }
have() { command -v "$1" >/dev/null 2>&1; }

section "System"
if [ -r /etc/os-release ]; then
    grep -E '^(PRETTY_NAME|VERSION_ID)=' /etc/os-release
fi
printf 'XDG_CURRENT_DESKTOP=%s\n' "${XDG_CURRENT_DESKTOP:-<unset>}"
printf 'XDG_SESSION_TYPE=%s\n' "${XDG_SESSION_TYPE:-<unset>}"
if have cinnamon; then
    cinnamon --version 2>/dev/null || echo "cinnamon --version failed"
else
    echo "cinnamon: not found (this project targets Cinnamon)"
fi

section "Tools"
for tool in gsettings python3 dbus-send bash; do
    if have "$tool"; then printf '%-10s ok\n' "$tool"; else printf '%-10s MISSING\n' "$tool"; fi
done

section "Cinnamon settings"
if have gsettings; then
    printf 'enabled-applets: %s\n' "$(gsettings get org.cinnamon enabled-applets 2>/dev/null)"
    printf 'cinnamon theme:  %s\n' "$(gsettings get org.cinnamon.theme name 2>/dev/null)"
    printf 'gtk theme:       %s\n' "$(gsettings get org.cinnamon.desktop.interface gtk-theme 2>/dev/null)"
    printf 'window theme:    %s\n' "$(gsettings get org.cinnamon.desktop.wm.preferences theme 2>/dev/null)"
fi

section "Installation"
for path in "$APPLET_DEST" "$THEME_DEST"; do
    if [ -d "$path" ]; then
        if [ -f "$path/.luna-xp-custom-owned" ]; then
            printf 'installed: %s\n' "$path"
        else
            printf 'present (not installed by this project): %s\n' "$path"
        fi
    else
        printf 'missing:   %s\n' "$path"
    fi
done
for path in "$HOME/.themes/Windows XP Luna" "/usr/share/themes/Windows XP Luna"; do
    [ -d "$path" ] && printf 'upstream theme found: %s\n' "$path"
done
if [ -d /usr/share/cinnamon/applets/menu@cinnamon.org ]; then
    echo "stock menu applet: present (/usr/share/cinnamon/applets/menu@cinnamon.org)"
else
    echo "stock menu applet: not found"
fi
if have gsettings && gsettings get org.cinnamon enabled-applets 2>/dev/null | grep -q "$APPLET_UUID"; then
    echo "applet on panel: yes"
else
    echo "applet on panel: no"
fi
[ -d "$STATE_DIR" ] && printf 'state dir: %s\n' "$STATE_DIR"

section "Lock screen and login screen"
if have cinnamon-screensaver; then
    echo "cinnamon-screensaver: $(cinnamon-screensaver --version 2>/dev/null || echo present)"
else
    echo "cinnamon-screensaver: not found (Cinnamon 6.8+ draws the lock screen itself)"
fi
if grep -qs "csstage" "$HOME/.themes/Luna-XP-Custom/gtk-3.20/gtk.css"; then
    echo "XP lock screen styles: present in ~/.themes/Luna-XP-Custom"
else
    echo "XP lock screen styles: missing (re-run scripts/install.sh)"
fi
if have gsettings; then
    echo "GTK theme in use: $(gsettings get org.cinnamon.desktop.interface gtk-theme 2>/dev/null)"
fi
bash "$(dirname "${BASH_SOURCE[0]}")/login-screen.sh" status 2>/dev/null | sed -n '1,4p' || true

section "Recent applet errors"
found=0
for log in "$HOME/.xsession-errors" "$HOME/.cinnamon/glass.log"; do
    if [ -r "$log" ]; then
        lines="$(grep -n "$APPLET_UUID" "$log" | tail -n 20)"
        if [ -n "$lines" ]; then printf '%s:\n%s\n' "$log" "$lines"; found=1; fi
    fi
done
if have journalctl; then
    lines="$(journalctl --user -b --no-pager 2>/dev/null | grep "$APPLET_UUID" | tail -n 20)"
    if [ -n "$lines" ]; then printf 'journal:\n%s\n' "$lines"; found=1; fi
fi
[ "$found" -eq 0 ] && echo "No log lines mention $APPLET_UUID."

section "Hints"
cat <<EOF
- Looking Glass (Alt+F2, type lg, Enter) shows applet errors live.
- Reload the applet after editing it:
    dbus-send --session --dest=org.Cinnamon.LookingGlass --type=method_call \\
      /org/Cinnamon/LookingGlass org.Cinnamon.LookingGlass.ReloadExtension \\
      string:$APPLET_UUID string:APPLET
EOF
