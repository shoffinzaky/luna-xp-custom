#!/usr/bin/env bash
# Static checks that need no desktop session. They prove syntax and
# consistency only; they do NOT prove the applet runs under Cinnamon/GJS.

set -euo pipefail
cd "$(dirname "${BASH_SOURCE[0]}")/.."

APPLET_DIR="applets/luna-xp-menu@custom"
fail=0
ok() { printf 'ok    %s\n' "$*"; }
bad() { printf 'FAIL  %s\n' "$*"; fail=1; }

# JSON files parse.
for f in "$APPLET_DIR/metadata.json" "$APPLET_DIR/settings-schema.json"; do
    if python3 -c 'import json,sys; json.load(open(sys.argv[1]))' "$f"; then ok "json $f"; else bad "json $f"; fi
done

# UUID in metadata matches the directory name.
uuid="$(python3 -c 'import json,sys; print(json.load(open(sys.argv[1]))["uuid"])' "$APPLET_DIR/metadata.json")"
if [ "$uuid" = "$(basename "$APPLET_DIR")" ]; then ok "uuid $uuid"; else bad "uuid $uuid != $(basename "$APPLET_DIR")"; fi

# Every key bound in applet.js exists in the schema, and every button
# callback named in the schema is a method in applet.js.
python3 - "$APPLET_DIR" <<'PY' || fail=1
import json, re, sys
d = sys.argv[1]
schema = json.load(open(f"{d}/settings-schema.json"))
js = open(f"{d}/applet.js", encoding="utf-8").read()
bad = False
for key in re.findall(r'settings\.bind\("([^"]+)"', js):
    if key not in schema:
        print(f"FAIL  bound key missing from schema: {key}"); bad = True
for key in re.findall(r'setValue\("([^"]+)"', js):
    if key not in schema:
        print(f"FAIL  setValue key missing from schema: {key}"); bad = True
for key, val in schema.items():
    if isinstance(val, dict) and val.get("type") == "button":
        cb = val.get("callback")
        if not re.search(rf'^\s+{re.escape(cb)}\(\)\s*{{', js, re.M):
            print(f"FAIL  button callback not found in applet.js: {cb}"); bad = True
layout_keys = set()
for v in schema.get("layout", {}).values():
    if isinstance(v, dict) and v.get("type") == "section":
        layout_keys.update(v.get("keys", []))
for k in layout_keys:
    if k not in schema:
        print(f"FAIL  layout references unknown key: {k}"); bad = True
print("ok    settings keys and callbacks" if not bad else "FAIL  settings consistency")
sys.exit(1 if bad else 0)
PY

# Assets referenced from applet.js exist.
for asset in $(grep -o '/assets/[A-Za-z0-9._-]*' "$APPLET_DIR/applet.js" | sort -u); do
    if [ -f "$APPLET_DIR$asset" ]; then ok "asset $asset"; else bad "asset $asset"; fi
done

# Stylesheet selectors stay inside the luna-xp namespace.
if grep -E '^[^ /*@}][^{]*\{' "$APPLET_DIR/stylesheet.css" | grep -v 'luna-xp' >/dev/null; then
    bad "stylesheet has selectors without the luna-xp prefix"
    grep -nE '^[^ /*@}][^{]*\{' "$APPLET_DIR/stylesheet.css" | grep -v 'luna-xp'
else
    ok "stylesheet namespace"
fi

# JavaScript syntax (Node is only a syntax parser here, not a GJS runtime).
if command -v node >/dev/null 2>&1; then
    for js in "$APPLET_DIR"/*.js; do
        if node --check "$js"; then ok "js syntax $js"; else bad "js syntax $js"; fi
    done
else
    printf 'skip  js syntax (node not installed)\n'
fi

# Lock screen stylesheet and login screen artwork.
LOCK_CSS="theme-overlay/gtk-3.0/luna-xp-lockscreen.css"
if [ -f "$LOCK_CSS" ] && grep -q '^\.csstage' "$LOCK_CSS"; then ok "$LOCK_CSS has .csstage"; else bad "$LOCK_CSS missing or has no .csstage rule"; fi
if [ -f "$LOCK_CSS" ]; then
    opens="$(tr -cd '{' < "$LOCK_CSS" | wc -c)"; closes="$(tr -cd '}' < "$LOCK_CSS" | wc -c)"
    if [ "$opens" -eq "$closes" ]; then ok "$LOCK_CSS braces balanced"; else bad "$LOCK_CSS braces unbalanced ($opens/$closes)"; fi
fi
for f in login-screen/background.png login-screen/logo.png; do
    if [ -f "$f" ] && [ "$(head -c 8 "$f" | od -An -tx1 | tr -d ' \n')" = "89504e470d0a1a0a" ]; then ok "$f is a PNG"; else bad "$f missing or not a PNG"; fi
done

# Shell scripts.
for f in scripts/*.sh tests/*.sh; do
    if bash -n "$f"; then ok "bash -n $f"; else bad "bash -n $f"; fi
done
if command -v shellcheck >/dev/null 2>&1; then
    if shellcheck -S warning scripts/*.sh tests/*.sh; then ok "shellcheck"; else bad "shellcheck"; fi
else
    printf 'skip  shellcheck (not installed)\n'
fi

exit "$fail"
