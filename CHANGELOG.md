# Changelog

## [Unreleased] – 1.0.0

### Added
- `luna-xp-menu@custom`: XP Luna-style two-column start menu for Cinnamon 6.x
  (header with avatar and name, Internet/E-mail, pinned and recent programs,
  program search, places column, All Programs flyout or inline list,
  Log Off / Turn Off Computer through the Cinnamon session manager).
- Green start button styled by the applet's own namespaced CSS.
- `scripts/install.sh` (`--dry-run`, `--activate`, `--reload`), `uninstall.sh`
  (`--restore-settings`), `doctor.sh`.
- `tests/static-check.sh` and a GitHub Actions workflow running it.
- XP-style "Turn off computer" (Stand By / Hibernate / Turn Off / Restart)
  and "Log Off" (Switch User / Log Off) dialogs replacing Cinnamon's end
  session dialog while the applet is on a panel; optional, falls back to the
  stock dialog on error. Supports Cinnamon 6.4, 6.6 (Linux Mint 22.3) and 6.8.
- Usage tutorial in Indonesian (`docs/TUTORIAL.md`).

### Not yet done
- Testing in a real Cinnamon session (see `docs/TESTING.md`).
