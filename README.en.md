[中文](README.md) · **English**

# dsh-theme-sakiko

丰川祥子 / Togawa Sakiko as the DSH web client: the **sakiko-chat** template's
moon-white room — silver-blue palette, falling music, the sidebar portrait, the
corner artwork, and 小祥 herself — rebuilt as a real client plugin over the live
app rather than a mock of it.

**Every piece of decoration sits on the app's bottom layer.** Nothing the theme
draws can cover a message, a session row, the composer or a dialog, at any window
size, because everything the app renders is painted on top of it. That is the
whole design, and it is why the artwork is not in `shell.overlay`.

![The sidebar: portrait, poem, signature](docs/sidebar.webp)

<table>
<tr>
<td><img src="docs/corners.webp" alt="The top-right ribbon and ghost signature"></td>
<td><img src="docs/settings.webp" alt="The 祥子主题 settings page"></td>
</tr>
</table>

## Quick start

Needs a working DSH with the **web** profile. Built against DSH `0.3.0-rc.2`;
nothing here is version-locked, but that is what it was tested on.

```bash
# 1. put the directory somewhere stable
git clone https://github.com/lightnf/dsh-sakiko-theme.git %DSH_HOME%\local-plugins\dsh-theme-sakiko

# 2. link it into the web profile
dsh plugin --profile web add %DSH_HOME%\local-plugins\dsh-theme-sakiko

# 3. restart DSH, then reload the page
dsh web
```

`%DSH_HOME%` is the harness's configuration root, `~/.dsh` by default. Downloading
the repository as a zip and unpacking it to the same place works just as well.

A client plugin is composed into the browser's boot graph at boot, so it takes a
restart to appear the first time. After that, a page reload is enough — see
[the restart table](#when-does-dsh-need-a-restart).

### The three things you will actually want to change

| To change | Do this | Cost |
|---|---|---|
| **The poem** in the sidebar | edit `poems.json` — a list of poems, each 1–4 lines | reload |
| **The portrait** and 小祥 | drop images into `gallery/portraits/` and `gallery/chibi.png` | reload |
| **How many portraits** rotate | add or remove files in `gallery/portraits/` | reload |
| Halo, petals, portrait level, corners, chibi | Settings → 祥子主题 | instant |

### When does DSH need a restart?

| Edited | Take effect |
|---|---|
| `poems.json` (the poems) | on reload |
| `gallery/` (the artwork) | on reload |
| `client.js` (every style, every decoration, the settings page) | on reload |
| **`index.js`** — the host half's code | **needs one DSH restart** |

Only the last row does, and it is not something a user of the theme ever touches:
the host half reads files and serves images, so once it is loaded, everything
editable is editable from outside the bundle. The settings page states this too,
in the 祥子主题 section.

## What it does

| Layer | Where | What |
|---|---|---|
| **Palette** | `ctx.theme.overrideTokens` | 73 `--dsw-*` tokens, each a `{ light, dark }` pair, plus 16 `--sak-*` decoration values |
| **Stylesheet** | one `data-plugin` `<style>` tag | Every rule the theme needs; all but one selector are this package's |
| **Backdrop** | a plugin-owned element on `document.body` | Corner light, the particle field, the sidebar portrait + poem + signature, the ribbon/bow/corners, the rose cluster, six static accents |
| **小祥** | `shell.overlay` | The one interactive piece; she takes the click and stands in the frame's right margin |
| **Hero mark** | `conversation.hero.brand.mark` | The blue bow in place of the falling fish on a blank session |
| **Settings** | `settings.section` | A 「祥子主题」 page with five switches |

## Why the backdrop is not in `shell.overlay`

The obvious seat for frame-wide art is the `shell.overlay` slot, and that is
where this plugin put it first. It cannot work there. The layout renders that
slot into a layer with `z-index: 20` and `position: absolute` — the
`.overlayLayer` rule in `@deepseek-ai/dsh-client-ui-layout` — which makes the
layer a stacking context. Anything inside it, including a child with
`z-index: -1`, is trapped above every column. Decorations there compete with the
conversation for the same pixels and win, which is backwards for artwork.

The backdrop is therefore an element the plugin appends to `document.body` with
`position: fixed; z-index: -1`. Inside the root stacking context that paints
after the canvas background and before every in-flow box, so the entire
application sits on top of it without any of it knowing the theme exists.

### Taking over the app's base surfaces

A backdrop alone would be invisible, because the app paints its own opaque
background. `tagSurfaces()` hands those few surfaces over: a qualifying box

* spans at least 60 % of the frame's height and is at least 40 px wide — a
  column, not a chip;
* is painted with exactly `--dsw-alias-bg-base` or
  `--dsw-specific-sidebar-fill`;
* is `position: static` or `relative`, so dialogs, drawers and menus are never
  touched even when they fill the frame.

The backdrop then repaints the same two tints underneath the artwork, so the
app looks identical — with the art showing through it. Tool cards, the composer,
menus and dialogs keep their own surfaces and are unaffected.

Since DSH 0.3, `ConversationRoot` also paints a `--dsw-alias-bg-base` fill on
itself. It sits behind the `main` and `main.conversation` slot seats — both
`display: contents` wrappers — at DOM depth 5, which is out of reach of the
four-level, 250-node walk; the chat column then became an opaque block while
plugin pages still let the backdrop through. `tagSurfaces()` therefore also
looks up the conversation root directly by its `data-phase` hook and runs it
through the same tests. The composer editor is the only other `data-phase`
element; it is too short and its background is transparent, so it is untouched.

### Four things that only the running client teaches you

Each of these cost a debugging round; they are the reason this section exists.

1. **`shell.overlay` is *declared* when the layout plugin applies**, which is
   before React has rendered a single node. The injection callback that builds
   the backdrop runs against an empty document: no frame to find, no sidebar to
   measure, no tokens on `body` yet. All the measurement work must wait for the
   frame to appear (`boot()` polls with `requestAnimationFrame`). Doing it up
   front is what left the theme running as palette-only, with `tagged: 0` and
   `rail: 0`, behind opaque surfaces.

2. **React owns the `className` of the surfaces being taken over.** The sidebar
   root rewrites it on every collapse — swapping in its `collapsed` class — which
   silently wiped the class used to clear it. The element then stayed in the
   plugin's "already taken over" set while being opaque again, so the sidebar
   covered the portrait for the rest of the session and every DOM reading said
   the portrait was fine. The clear is an **inline `!important` declaration**,
   which survives className rewrites and outranks any author rule.

3. **A collapse is a pure size change, so a mutation observer never sees it.** A
   surface rejected at rail width, or one that only grows back on expand, has to
   be re-scanned on resize as well as on DOM changes. The observer therefore does
   both.

4. **`elementFromPoint` cannot see the backdrop**, because the backdrop is
   `pointer-events: none` and is skipped by hit testing. Reading "what is on top
   of the portrait" that way returns the app's own elements and tells you nothing
   about what is painted over it. Compare computed backgrounds instead.

### Placement

The chat-area art is placed against the conversation column, never against the
frame: `--sak-x` is where that column starts and `--sak-w` is how wide it is,
both derived from `--sak-rail`, which the plugin republishes from a
`ResizeObserver` on the sidebar. So dragging or collapsing the sidebar moves the
bouquet and the accents with the column, and the composition around the input
card is unchanged — which is the whole point of anchoring the roses there.

The template's own numbers are carried over where the real UI has an analogue:

| Element | sakiko-chat | Here |
|---|---|---|
| Bow | `.bow{left:8px;top:6px;width:58px;rotate(-9deg)}` on a 78px header | same, inside the conversation column (the real header is 76px) |
| Ribbon | `.deco-right{right:26px;top:6px}` with a 230px image | same |
| Ghost signature | `.sign-ghost{right:-6px;top:2px;font-size:40px;rotate(-6deg)}` | same |
| Poem | `.poem-art{left:53%;top:150px;width:340px}` inside `.flow` | 53 % of the conversation column, 150px below the header |
| Accents | six fixed `left` percentages of `.flow` | same percentages of the column |
| Roses | `.rose-bl{left:-52px;bottom:-46px;width:350px;scaleX(-1)}` | same, minus 52px from the column's left edge |
| Portrait | `.side-art{left:0;right:0;bottom:34px}` | sidebar column, bottom-aligned above the settings row |
| Chibi | `.chibi{right:2px;bottom:-8px;width:150px}` | same, in `shell.overlay` |

Two differences are real and not fixable: the template's composer is full-width
where the real one is a centred card, so the bouquet sits beside a card rather
than under a bar; and the template's sidebar is a fixed 232px where the real one
is 264–420px and collapsible, so sizes are expressed against the measured column
rather than as fixed pixels.

The sidebar's width is measured **by token, not by class name**: the sidebar is
the tallest full-height box flush with the left edge whose computed background
equals `--dsw-specific-sidebar-fill`. Class names in this app are per-build
hashes; the token is a published contract.

### The bow and the title

The bow sits at the conversation column's left edge, exactly where the template
puts it. The real header insets its content by only 20px, so the session title
and the tab row start underneath the ribbon. The template's own header reserves
56px for precisely this reason, so the theme applies the same idea:

```css
[data-phase] header { padding-left: 80px !important }
```

The conversation root carries the shell's own `data-phase` hook, and this is one
of the **only three** rules in the sheet that select shipped markup. An earlier
attempt found the header at runtime by geometry and tagged it — that was a lot of
machinery for one number, and it was broken twice over (a live `getComputedStyle`
read, and a slot seat between the root and the `<header>`). One selector is the
whole fix.

The other two remove opaque bands the app paints over the decoration, because
the theme's art lives *underneath* everything:

```css
/* the session list's 24px scroll fade, which would lie across the portrait */
[data-slot="sidebar.workspaces"] [class$="_fade"] { display: none !important }

/* the composer seat's own backdrop, opaque from 36px down, which cut the
   bottom off the rose cluster */
[data-composer-seat] { background-image: none !important }
```

Neither could be identified by class: hashes are per-build. The first keys off
the slot seat the list lives in and matches the one thing that distinguishes the
element, a class ending in `_fade`; the second uses the shell's own
`data-composer-seat` attribute.

The selftest asserts this exact set of three shipped selectors and nothing else,
so restyling shipped markup cannot creep in unnoticed.

### Portrait, caption and the bottom of the page

Three details of how she sits in the sidebar, all of them consequences of the art
being on the bottom layer:

- **She is the last decoration painted**, so the rose cluster and the six static
  accents read as being *behind* her. The bouquet spills about 52px into the
  sidebar by design (`left: calc(--sak-x - 52px)`); at the default `柔和` level
  her opacity is 0.62, so that overlap shows through her rather than vanishing.
- **She reaches the page bottom** (`.sak-side { bottom: 0 }`), as the template
  has her. The settings row has no background of its own to move out of the way —
  `dsh-client-ui-settings-general` already gives the trigger `background: 0 0` —
  so the theme dissolves her feet instead, with a `.sak-foot-fade` gradient
  painted over her, leaving the row a calm ground.
- **The quote and signature are one caption block, wholly above her box.** They
  used to be two separate absolutely positioned lines, one of which sat *inside*
  her box and was washed out by the head fade painting over it. As a block
  outside the box, neither the image nor that gradient can reach it — and it
  mirrors the template, where both lines are ordinary flow and only the portrait
  is positioned.

### The chibi animates on demand

The chibi's bob, the image's `sak-breathe` / `sak-sway` and the heart pulse used
to loop forever, with `filter: drop-shadow` on `.sak-chibi-jelly`. On the test
machine this 150px decoration kept the renderer's compositor and the GPU busy
on every frame: idle CPU for the app went from roughly 6 % to the low teens, and
disabling only the chibi brought it back near the baseline. Two effects stacked:
several nested `transform` animations re-composited each frame, and the
drop-shadow filter sat on an ancestor of the moving subtree, forcing a re-raster
every frame. Separately, `.sak-chibi-img`'s `sak-breathe` and `sak-sway` both
wrote `transform`; the later sway overrode breathe completely, so the breathe
animation was computed and discarded every frame.

Now there is no filter and the three ambient animations only start on
`:hover` / `:focus-visible`; at rest she does not move. The click squash and
bubble are unchanged. The selftest checks that no resting chibi rule carries
`animation:` and that the filter is gone.

### The poem library

The sidebar's verse is picked at random on every page load from **`poems.json`**
beside the package — an array of poems, each an array of 1–4 lines:

```json
[
  ["即使世界嘈杂，", "我依然想让温柔的歌声", "被你听见。"],
  ["灯亮之前，", "我先把手放在琴键上", "等第一个音。"]
]
```

**Edit it and reload the page. No rebuild.** A plugin package serves exactly one
file to the browser, so `poems.json` cannot simply be fetched. Instead the host
half answers the shell's `webserver/index-inject` event — which fires fresh on
*every* index render — with a `global` row carrying the library:

```js
ctx.on('webserver/index-inject', (table) => {
  table.push({ kind: 'global', name: '__SAKIKO_POEMS__', value: readPoems() })
})
```

Notes:

- **1–4 lines per poem.** Taller ones would climb into the session list, because
  the caption is anchored above the portrait and grows upward.
- A malformed file is reported on the host console and dropped; the theme then
  falls back to the copy inlined at build time, so the sidebar never goes
  wordless. A single bad entry is skipped rather than failing the whole file.
- `tools/build.mjs` inlines the same file as that fallback and **fails loudly** on
  a malformed entry, so running the build doubles as a validator.
- Two reloads in a row never show the same poem, and neither does the portrait —
  both remember their last pick in `localStorage`.
- **The host half mounts when DSH starts**, so *this code* needs one DSH restart
  to take effect — the same as any plugin update. After that it is read **fresh
  on every index render**, so editing `poems.json` and reloading the page is all
  it takes, for good. The inlined copy renders only until that first restart.
- **Reloading the page is the whole workflow**, and the settings page says so in
  as many words. An earlier version offered a 重新读取 button here; it was removed
  because it could only ever fail before the host half had been loaded once, so it
  promised a live reload it could not deliver. It also bought almost nothing: a
  reload already picks both up.
- **Only one edit needs a DSH restart, and it is not one a user makes:** changing
  `index.js`, the host half's code. Editing `poems.json`, adding artwork to
  `gallery/`, and every change to `client.js` take effect on a reload. The
  settings page and this README both state that, so nobody has to guess.

### The gallery — your own artwork

`gallery/` holds the artwork the theme draws. Whatever is in it **replaces** the
inlined art, and how many portraits it holds is how many the theme rotates
through:

```
gallery/
├── portraits/      one portrait per file, any names — three files, three portraits
├── chibi.png       the bottom-right chibi, fixed basename
└── README.md       the fuller guide, sizes and all
```

Drop files in, then **reload the page**. Add or remove files to change the count.
An empty folder — or no folder at all — means the artwork inlined at build time is
used, which is what ships.

The images are **not** inlined: the host half registers a route and the browser
fetches them, so there is no bundle-size cost and no build step.

### The one HTTP surface

Because a plugin package serves only `client.js`, anything the browser needs
beyond it has to be routed by the host half itself:

```js
ctx.webServer.register({ kind: 'prefix', path: '/sakiko-theme', handler: serve })
```

That route serves **image files under `gallery/` and nothing else** — the library
and the artwork listing reach the browser through the index injection above, so
there is no JSON endpoint to get wrong. Since it is the one place this package
opens a port, the confinement is deliberate and tested:

- a gallery path is `resolve`d and then required to still sit inside the gallery
  directory, which is what stops the encoded-slash form (`gallery/..%2fpoems.json`)
  — a literal `..` is normalised away by `new URL()` before the handler sees it, so
  only the encoded form really exercises the guard;
- extensions are a whitelist, so no other file type can be named;
- everything but `GET`/`HEAD` is refused.

An earlier version also served `poems.json` and `manifest.json` for a settings
refresh button. Removing that button removed both endpoints, which is why the
route is now this small.

The selftest mounts the host half and drives that route, including the traversal
attempts, and asserts the JSON endpoints stay gone.

### Why the decoration values are tokens

`ctx.theme.overrideTokens` accepts arbitrary names, and the layout presenter
writes every key of the composed snapshot onto `body` as an inline custom
property — after `composeActive` has already picked the value for the active
colour scheme. Declaring the decoration's own values as `--sak-*`
`{ light, dark }` pairs therefore buys dark mode with no
`prefers-color-scheme` query, no `body[data-ds-dark-theme]` selector, and no
listener of ours.

### The particle field

Force-based, ported from the template's third iteration:
`a = gravity + wind·windK + turbulence − v·drag`. Wind is a **strength** field,
so a mote's fall speed is never hijacked by the pointer — the failure mode that
made the template's first two attempts feel sticky. Two fields stay separate:
`cursorWind` acts only within 111 px of the pointer, and `windField` is a heavily
damped, hard-capped (≤ 70 px/s) global residue that supplies the afterglow
without letting distant motes react uniformly. It is a `<canvas>` rather than 30
DOM nodes, capped at a 1x backing store and 30 fps; switching the particle
preference off cancels the whole rAF loop, a hidden tab stops it too, and it is
skipped entirely under `prefers-reduced-motion`.

## Install on another machine

See [Quick start](#quick-start) for the four commands. The package is
self-contained: `client.js` carries the ten built-in WebP artworks inline as
data URIs, so there is nothing else to copy — `docs/` is only for this README,
and `gallery/` starts empty on purpose.

To move an install, copy the whole directory and run `add` again on the new
machine; nothing lives outside it.

Uninstall:

```sh
dsh plugin --profile web remove dsh-theme-sakiko
```

Removing it that way is the supported route. Do not hand-edit the profile's
composition, and do not delete the directory while it is still listed as a
profile bundle.

### Two rules (both learned the hard way)

1. **Never add a second `insert` for `id: theme-sakiko` to the profile's
   `cordis.patch.yml`.** A top-level `insert` appends and is not deduplicated by
   id, so the row mounts twice and the second mount trips the registry's
   duplicate-name check — which aborts the boot. `cordis.patch.yml` in this
   package is the only insert this row needs. To change configuration, target
   the row by id and restate its whole config.
2. **Never delete or move this directory while it is listed in
   `dsh.profile.bundles`.** The next boot fails with
   `cannot resolve profile bundle "dsh-theme-sakiko"`.

## Layout

| File | Role |
|---|---|
| `index.js` | Host (node) half — injects the poem library and the gallery listing into every index render, and serves the `/sakiko-theme` route |
| `poems.json` | **Editable** poem library for the sidebar; edit and reload, no rebuild |
| `gallery/` | **Editable** artwork — drop images in to replace the portraits and 小祥, and to set how many there are |
| `client.js` | **Generated** browser bundle: the `window.__ModuleLoader__.load` envelope around `src/*` |
| `src/theme.js` | The hand-written plugin body — palette, stylesheet, backdrop, particle engine, components |
| `src/assets.generated.js` | **Generated** `ASSETS` table of WebP data URIs |
| `assets/` | **Master artwork** — the ten PNGs the build consumes: the three portraits, 小祥, the ribbon, the bow, the poem, the roses, the notes, the avatar |
| `tools/build-assets.mjs` | `assets/` → `src/assets.generated.js` (trim, downscale, encode) |
| `tools/build.mjs` | `src/*` + `poems.json` → `client.js`, with a parse check, a module-table check and a poem-library check |
| `tools/lint-template.mjs` | Catches a stray backtick inside the stylesheet template |
| `selftest.mjs` | Pre-flight: loads the bundle, runs it against a fake shell, mounts the host half and drives its route, renders every component (111 checks) |
| `docs/` | The three images in this README; nothing the plugin loads |
| `backup/` | The v0.1.0 palette-only `client.js`, kept for a one-command rollback |

Generated files are committed on purpose: the harness reads `client.js` straight
off disk, so a clone is installable without a build step.

**`assets/` versus `gallery/`:** `assets/` holds the masters, and is only touched
when regenerating `src/assets.generated.js` (`npm run build:assets`, needs sharp).
To change the artwork you do **not** need that path — drop images into `gallery/`
and reload.

## Verification

```sh
node tools/lint-template.mjs   # a backtick in a CSS comment ends the template
node tools/build.mjs
node selftest.mjs
```

`selftest.mjs` builds a **fake shell shaped like the real one** — a frame holding
a sidebar column, a conversation column, a tool card, a positioned panel and the
`[data-shell-overlay]` layer, each painted with the published surface tokens —
and drives the plugin through the real sequence:

* the app is **not** rendered when `apply()` runs, exactly as in the browser, and
  the test asserts nothing is measured or taken over at that point;
* frame the app, flush animation frames, and assert it starts following it;
* assert the takeover rules — the frame, the sidebar and the conversation column
  are cleared; the tool card (too short), the positioned panel and the overlay
  layer are not;
* **rewrite the `className` of a taken-over surface**, as React does on collapse,
  and assert the clear survives — this is the regression the inline declaration
  exists for;
* collapse, expand and resize the sidebar, and assert the rail is republished,
  the portrait is slid away by transform rather than resized or hidden, and a
  surface that only appears through a resize is still taken over;
* render every registered component with a structural React stub, and check the
  tree against the stylesheet and the asset table;
* assert the header inset clears the bow, that the list's scroll fade and the
  composer seat's backdrop are dropped, and that **the shipped selectors are
  exactly those three rules** — any other would fail the check, so restyling
  shipped markup cannot creep in unnoticed;
* assert the paint order inside the backdrop — the roses before her, the foot
  fade after her — and that the caption is a block outside her box holding both
  lines, neither of them positioned inside it;
* tear down through every disposer and assert the element, the declarations, the
  derived properties and the observers are all gone.

It also parses `client.js` and asserts every `require()` in it is a key of the
shell's frozen platform module table (9 keys) — a missed entry is a boot-stage
throw in the browser.

### Rebuild

```sh
node tools/build-assets.mjs   # only when the artwork changes
node tools/build.mjs
node selftest.mjs
```

`tools/build-assets.mjs --src <dir>` reads a different artwork checkout;
`--quality` / the per-entry `q` fields retune the encoding. Artwork is trimmed to
its ink bounding box and kept at **2× its rendered size** — enough for a HiDPI
screen, small enough that all ten images are ~390 KB of WebP, 522 KB once
base64-encoded, 87 % of the 599 KB bundle.

## Retuning

| Want to change | Edit |
|---|---|
| Colours | `TOKENS` in `src/theme.js` |
| Decoration opacity, size, position | the `--sak-*` entries in `TOKENS`, or the matching rule in `CSS` |
| Which surfaces are taken over | `tagSurfaces()` |
| Particle feel | `KINDS` (weight / `windK` / `drag` / `vy0`), `particleTarget()`, `GRAVITY`, `CURSOR_R`, `CURSOR_MAX`, `FIELD_MAX` |
| What 小祥 says | `BUBBLE_LINES` |
| The sidebar poems | `poems.json` — then reload. Only the inlined fallback needs a rebuild |
| The static accents | the `ACCENTS` table |
| Which portraits exist | the `SIDE_ART` array + the `ART` table in `tools/build-assets.mjs` |
| The defaults | `DEFAULT_PREFS` |

Then `node tools/build.mjs && node selftest.mjs`, and reload the page. The host
watches package files and revisions the bundle URL, so a refresh normally picks
the change up; if it does not, restart DSH.

### Checking that the host is serving the bundle

The bundle is not at a per-file URL. Every advertised URL is a **combo** URL
built from the boot graph, and only exact advertised combinations are answered:

```
/plugins/??dsh-theme-sakiko/client.js&rev=<rev>
```

`/plugins/dsh-theme-sakiko/client.js` returns 404 by design — that route does no
filesystem lookup. Read the real URL out of `window.__DSH_BOOT__` in the page.

## Known trade-offs

1. **The sidebar portrait shares its column with the session list.** She is
   painted underneath it, so the list always wins — that is what `柔和` means,
   and `关闭` gives the column back entirely with one click.
2. **Preferences are browser-local** (`localStorage`), not durable host settings.
   A `settingsScope`-backed preference would need a host half registering a
   namespace through `ctx.settings.register(ns, schema)` plus a settings provider;
   that is a lot of machinery for how this window draws flowers, and it would put
   theme state into `settings.yaml`.
3. **The artwork is a bitmap.** The poetry and the treble clef in `deco-poem` are
   painted pixels, not text, so the words cannot be changed without editing the
   source image — the same constraint the template documents. The attribution
   line that used to sit under it (`—— 丰川祥子`) was removed from the source art
   on 2026-09-12, because the verses are not hers and signing them was
   misleading; the geometry is unchanged, so nothing else needed adjusting.
4. **`--dsw-*` state colours are deliberately left stock** (success / warn /
   error), so status never becomes ambiguous in a themed UI.
5. **Dropping the composer seat's backdrop has a visual cost.** It exists so
   messages fade out as they scroll behind the composer. Without it a long
   transcript runs right down to the bottom and stays visible in the gaps beside
   the composer card. The rose cluster is no longer sliced, which is what was
   asked for — if the tail ever looks busy, re-add a gradient that goes opaque
   only below the bouquet rather than removing it entirely.
6. **Three defensive choices were made while chasing bug 2 above and are kept on
   their own merits, not because they were proven to matter**: the backdrop has
   no `contain` (an `overflow` rule already clips it), a collapsed sidebar slides
   the portrait out by `transform` instead of resizing or hiding it (which also
   gives the slide animation), and the head-fade is a gradient element rather
   than a `mask-image` (one fewer composited layer).

## Provenance, licence and credits

**The whole repository is MIT** — see [LICENSE](LICENSE). That covers the code
(`index.js`, `client.js`, everything under `src/` and `tools/`), the ten master
images in `assets/`, the copies inlined into `src/assets.generated.js`, the poems
in `poems.json`, and this documentation. Use it, fork it, ship it, sell it — no
separate permission needed.

Three notes, none of which narrows the grant:

- **The artwork is AI-generated.** The ten images in `assets/` came out of an AI
  image model and carry the same terms as the code. Some jurisdictions do not
  recognise copyright in purely machine-generated images; that only ever makes
  them freer to use, not less.
- **The poems are original text** written for this theme, and are deliberately
  not attributed to the character.
- **Togawa Sakiko is someone else's character.** She belongs to the rights
  holders of *BanG Dream! It's MyGO!!!!! / Ave Mujica*. This is an unofficial fan
  theme with no affiliation, and no claim is made to the character.

The layout, the particle physics and the bubble behaviour come from the
`sakiko-chat` template (`chibi-sakiko`, `avatar-sakiko`, `bow-blue`,
`deco-notes`, `deco-poem`, `deco-roses`, `deco-topright`, `side-sakiko-1/2/3`,
and its `KINDS` table and `BUBBLE_LINES`). The settings, token and slot
integration, the host route and the test suite are this package's.

## Changes

See [CHANGELOG.md](CHANGELOG.md).
