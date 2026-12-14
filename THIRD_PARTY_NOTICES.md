# Third-party notices

## Upstream theme

The `Windows XP */` theme directories come from
[B00merang-Project/Windows-XP](https://github.com/B00merang-Project/Windows-XP)
(commit `7637830906823af40a3cd7e7079be753d8b7d679`), licensed GPL-3.0. They are
kept unmodified; `scripts/install.sh` installs a renamed copy of
`Windows XP Luna` as `Luna-XP-Custom`.

Some upstream bitmaps (for example the start button and panel images in
`Windows XP */cinnamon/`) appear to imitate Windows XP artwork. Their original
provenance is not documented upstream. This fork redistributes them as upstream
does, under upstream's terms, and makes no further claim about their rights.

## Added in this fork

| File | Author | License |
|---|---|---|
| `applets/luna-xp-menu@custom/*.js, *.json, *.css` | Luna XP Custom contributors | GPL-3.0-or-later |
| `applets/luna-xp-menu@custom/assets/start-icon.svg` | Luna XP Custom contributors (original crescent-moon orb) | CC0 1.0 |
| `scripts/`, `tests/`, `docs/` | Luna XP Custom contributors | GPL-3.0-or-later |

No Microsoft logos, fonts, sounds, icons or wallpapers are added by this fork.
The menu uses icons from the user's installed icon theme and the font
`Tahoma` only if the user has it; otherwise Liberation Sans / DejaVu Sans.

Parts of the applet follow patterns from Cinnamon's own `menu@cinnamon.org`
(GPL-2.0-or-later), e.g. walking the CMenu tree; no code was copied verbatim.
