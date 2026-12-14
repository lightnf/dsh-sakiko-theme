# Changelog

Notable changes to `dsh-theme-sakiko`. This is a personal fan theme, so the
version line tracks the theme rather than the harness.

## 0.3.2 — 2026-12-15

### Performance

- **The chibi no longer animates at rest.** Her bob, the image's transform
  animation(s) and the heart pulse ran forever, and a `drop-shadow` filter sat
  on an ancestor of the animated image. That kept the renderer's compositor and
  the GPU busy on every frame while the theme was idle. The filter is gone and
  the three animations are now `:hover` / `:focus-visible` only; clicking still
  plays the jelly squash and bubble.
- **Dropped a dead animation.** `.sak-chibi-img` listed both `sak-breathe` and
  `sak-sway`; both wrote `transform`, so the later sway completely overrode
  breathe. Chrome computed and discarded it every frame. Only sway remains.
- **The particle field no longer computes while hidden.** Switching its
  preference off used to only set `display: none`; the rAF loop kept advancing
  and clearing the offscreen canvas. It is now started and stopped by the
  preference, runs at 30 fps instead of the display's refresh rate, and uses a
  1x backing store instead of 1.25x. With the full theme after the chibi fix,
  the remaining particle cost dropped from about 2.7 to under 1 percentage point
  of Task Manager CPU on the test machine.

### Tests

- Two checks assert the chibi's resting rules carry no `animation:` and that the
  drop-shadow filter is gone; one pins the particle field's preference gate,
  frame cap and backing DPR. 111 checks.

## 0.3.1 — 2026-12-15

### Fixed

- **The chat column hid the backdrop again in DSH 0.3.** The conversation root
  now paints its own `--dsw-alias-bg-base` fill, and the `main` /
  `main.conversation` slot seats (`display: contents` wrappers) put it at DOM
  depth 5 — outside the four-level, 250-node walk in `tagSurfaces()`. The chat
  column showed only its flat fill while global pages such as the plugin manager
  stayed decorated. `tagSurfaces()` now also considers the `data-phase`
  conversation root directly via that hook; the composer editor (the other
  `data-phase` element) is too short and transparent, so it stays untouched.

### Tests

- The fake shell now carries the five-level slot chain and the composer editor,
  with regression checks for both. The host-half mock invokes `ctx.inject`,
  matching the current `index.js` inject-form registration. 108 checks.

## 0.3.0 — 2026-09-12

The version that moved the decoration behind the interface instead of over it,
and made the two things a user would want to change editable from outside the
bundle.

### The decoration is now the real bottom layer

- The backdrop moved out of `shell.overlay` onto `document.body` at
  `z-index: -1`. Inside the overlay it sat in a stacking context above every
  column, so a `z-index: -1` child was trapped above the app rather than under
  it. This is what makes the room a room.
- The app's own base surfaces are taken over by **token**, not by class, and
  cleared with an inline `!important` declaration — React owns that `className`
  and swapping it silently restored the opaque surface.

### Fixed

- **The bow overlapped the conversation title.** The header takes an inset from
  the bow's own geometry. One rule, keyed off the shell's `data-phase` hook.
- **The session list's bottom scroll fade lay across the portrait.** Dropped.
- **The composer seat's backdrop cut the bottom off the rose cluster.** Dropped.
- **The rose cluster painted over the portrait.** The portrait is now the last
  decoration appended, so the bouquet and the static accents read as being
  behind her.
- **The signature was washed out.** It lived *inside* the portrait's box, where
  the head fade painted over it. The quote and signature are now one caption
  block, wholly above that box.
- **The portrait stopped 46px short of the page bottom.** She now reaches it,
  and a foot-fade gradient dissolves her ankles so the settings row keeps a calm
  ground — the settings trigger has no background of its own to move.

### Added

- **`poems.json`** — the sidebar's poem library, several poems, one picked per
  load with no repeat. Edit it and reload; no rebuild.
- **`gallery/`** — drop images in to replace the portrait and the chibi, and to
  change how many portraits the theme rotates through. Fetched over the plugin's
  own route, so the bundle does not grow.
- A settings page (`设置 → 祥子主题`) with toggles for the halo, the petal field,
  the portrait level, the corner decoration and the chibi.
- `LICENSE`, `CHANGELOG.md`, `.gitignore`, and this documentation set.

### Licence corrected

An earlier draft of this release split the licence: MIT for the code, and a
"third-party material, non-commercial use only, rights remain with their owners"
note for the artwork. **That was wrong** — it assumed the images were official
character art without anyone checking. They are AI-generated. The whole
repository is MIT now, with two factual notes that do not narrow it: the artwork
came out of an AI image model, and Togawa Sakiko belongs to the rights holders of
*BanG Dream! It's MyGO!!!!! / Ave Mujica* (this is an unofficial fan theme).

If you took the earlier revision and treated the artwork as restricted: you did
not have to.

### Removed

- **A settings "refresh" button.** It promised "点这里立即生效，不用刷新" while
  the route it called could not exist until DSH had been restarted once — it
  could only ever fail on first use, and a reload already did the same job. Its
  removal also deleted the `/sakiko-theme/poems.json` and
  `/sakiko-theme/manifest.json` endpoints, so the route now serves image files
  and nothing else.

### Verification

The selftest grew from 72 to **106 checks** and now mounts the host half for
real: it loads `index.js`, captures the route it registers, and drives that
route — including path-traversal attempts. That test found a genuine bug: the
JSON endpoints were matched with `endsWith`, so `gallery/..%2fpoems.json`
reached the library by a path the directory check never saw.

## 0.2.0

- The decoration overlay, the particle field, the corner artwork and the chibi,
  ported from the `sakiko-chat` template.
- The palette as a `--sak-*` token layer over the harness's own `--dsw-*` set,
  so light and dark each get their own values with no preference media query.

## 0.1.0

- Palette-only first cut. Superseded by 0.2.0; kept as
  `backup/client.v0.1.0.js` because it is the one build that cannot cover
  anything.
