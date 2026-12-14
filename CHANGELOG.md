# Changelog

## [Unreleased] – 1.0.0

### Added
- `luna-xp-menu@custom`: XP Luna-style two-column start menu for Cinnamon 6.x
  (header with avatar and name, Internet/E-mail, pinned and recent programs,
  program search, places column, All Programs flyout or inline list,
  Log Off / Turn Off Computer via the native session dialogs).
- Green start button styled by the applet's own namespaced CSS.
- `scripts/install.sh` (`--dry-run`, `--activate`, `--reload`), `uninstall.sh`
  (`--restore-settings`), `doctor.sh`.
- `tests/static-check.sh` and a GitHub Actions workflow running it.

### Not yet done
- Testing in a real Cinnamon session (see `docs/TESTING.md`).
