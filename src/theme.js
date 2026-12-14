/**
 * dsh-theme-sakiko — browser half, plugin body.
 *
 * 丰川祥子 / Togawa Sakiko as the DSH web client's look: the sakiko-chat template's
 * moon-white-and-silver-blue room, rebuilt as a real UI layer over the live app.
 *
 * ## Why the decoration is not in `shell.overlay`
 *
 * The obvious seat for frame-wide art is the `shell.overlay` slot, and that is
 * where this plugin used to put it. It cannot work there. The layout renders
 * that slot into a layer with `z-index: 20` and `position: absolute`
 * (`@deepseek-ai/dsh-client-ui-layout`, `.overlayLayer`), which makes the layer
 * a stacking context: anything inside it — including a child with
 * `z-index: -1` — is trapped above every column by construction. Decorations
 * placed there fight the conversation for the same pixels and win, which is
 * exactly backwards for artwork.
 *
 * So the decoration lives in a **backdrop**: an element this plugin appends to
 * `document.body` with `position: fixed; z-index: -1`. Inside the root stacking
 * context that paints after the canvas background and before every in-flow
 * box, so the entire application — transcript, session list, composer, cards,
 * dialogs — sits on top of it without any of them knowing it exists.
 *
 * The app's own base surfaces are opaque, so a backdrop alone would be
 * invisible. Those few surfaces are therefore handed over to the backdrop:
 * `tagSurfaces()` finds the boxes painted with `--dsw-alias-bg-base` /
 * `--dsw-specific-sidebar-fill` that are large enough to *be* the app
 * background, tags them with a class of ours, and the stylesheet clears them
 * while the backdrop repaints the same tint underneath the art. Dialogs, menus
 * and tool cards keep their own opaque surfaces and are untouched.
 *
 * `shell.overlay` keeps one occupant: 小祥. She is interactive, she is the one
 * piece that has to be able to receive a click, and she stands in the frame's
 * right margin where there is nothing to cover.
 *
 * ## The other two contributions
 *
 *   1. **Tokens** — one `ctx.theme.overrideTokens` layer. Every `--dsw-*` colour
 *      is a `{ light, dark }` pair, so the user's own Appearance choice keeps
 *      working and unloading restores the stock palette exactly.
 *   2. **A stylesheet** — a `data-plugin` style tag, owned and reaped exactly
 *      like every shipped package's.
 *
 * The custom `--sak-*` entries are *also* tokens. The layout presenter writes
 * every key of the composed snapshot onto `body` as an inline custom property,
 * and `composeActive` has already picked the value for the active colour
 * scheme — so a `--sak-*` pair gives dark mode for free: no
 * `prefers-color-scheme`, no `body[data-ds-dark-theme]` selector, no second
 * stylesheet.
 *
 * This file is a fragment. `tools/build.mjs` wraps it, together with the
 * generated `ASSETS` table, in the `window.__ModuleLoader__.load` envelope that
 * becomes `client.js`. It is plain JavaScript on purpose: plugin bundles are
 * not compiled.
 */

const React = require('react')

/* ------------------------------------------------------------------ *
 * 1. Identity and palette
 * ------------------------------------------------------------------ */

/** Layer identity: one override layer per source, replaced rather than stacked. */
const SOURCE = 'dsh-theme-sakiko'

/** One token value pair — the light-scheme and dark-scheme value. */
const pair = (light, dark) => ({ light, dark })

/** Same value in both palettes. */
const both = (value) => pair(value, value)

/** The handwritten signature face, as the template specifies it. */
const FONT_HAND = '"Segoe Script","Bradley Hand","Brush Script MT","Lucida Handwriting",cursive'
/** The poem face. */
const FONT_POEM = '"Songti SC","SimSun","Noto Serif SC",serif'

/**
 * The palette. Light mode is the template's moonlit paper: cool white surfaces,
 * ink-blue text, periwinkle decoration. Dark mode is a night rehearsal room:
 * deep glacial navy, silver text, the same blue holding the accent.
 *
 * Semantic state colours (success / warn / error) are deliberately left to the
 * stock palette so status stays unambiguous.
 */
const TOKENS = {
  // ── surfaces ────────────────────────────────────────────────────────────
  '--dsw-alias-bg-base': pair('rgb(247, 249, 253)', 'rgb(13, 18, 30)'),
  '--dsw-alias-bg-layer-1': pair('rgb(255, 255, 255)', 'rgb(19, 25, 39)'),
  '--dsw-alias-bg-layer-2': pair('rgb(243, 246, 252)', 'rgb(25, 33, 50)'),
  '--dsw-alias-bg-layer-3': pair('rgb(255, 255, 255)', 'rgb(32, 41, 61)'),
  '--dsw-alias-bg-overlay': pair('rgb(236, 241, 250)', 'rgb(38, 48, 70)'),
  '--dsw-alias-bg-module-platform': pair('rgb(239, 244, 252)', 'rgb(25, 33, 50)'),
  '--dsw-alias-bg-multi-select': pair('rgb(241, 246, 253)', 'rgb(28, 36, 54)'),
  '--dsw-alias-bg-skeleton': pair('rgba(96, 128, 178, 0.08)', 'rgba(168, 198, 240, 0.10)'),

  // ── feature surfaces ────────────────────────────────────────────────────
  '--dsw-specific-sidebar-fill': pair('rgb(238, 242, 250)', 'rgb(15, 21, 34)'),
  '--dsw-specific-input-major': pair('rgb(255, 255, 255)', 'rgb(22, 29, 45)'),
  '--dsw-specific-login-input': pair('rgb(246, 249, 254)', 'rgb(19, 26, 41)'),
  '--dsw-specific-menu': pair('rgb(255, 255, 255)', 'rgb(34, 43, 63)'),
  '--dsw-specific-selector': pair('rgb(240, 245, 253)', 'rgb(30, 39, 58)'),
  '--dsw-specific-tip': pair('rgb(243, 247, 253)', 'rgb(28, 36, 54)'),
  '--dsw-specific-bubble': pair('rgb(236, 242, 252)', 'rgb(30, 40, 60)'),
  '--dsw-specific-bubble-highlight': pair('rgb(214, 228, 248)', 'rgb(44, 60, 88)'),
  '--dsw-specific-sidebar-nav-item-active': pair('rgb(224, 233, 248)', 'rgb(32, 42, 62)'),
  '--dsw-specific-sidebar-nav-item-active-accent': pair('rgb(202, 218, 242)', 'rgb(46, 62, 90)'),
  '--dsw-specific-sidebar-nav-item-hover': pair('rgb(240, 245, 252)', 'rgb(26, 34, 51)'),

  // ── text ────────────────────────────────────────────────────────────────
  '--dsw-alias-label-primary': pair('rgb(22, 30, 48)', 'rgb(232, 238, 250)'),
  '--dsw-alias-label-primary-dimmed': pair('rgb(38, 50, 74)', 'rgb(206, 218, 238)'),
  '--dsw-alias-label-primary-bluish': pair('rgb(32, 60, 106)', 'rgb(214, 228, 248)'),
  '--dsw-alias-label-primary-foreground': pair('rgb(255, 255, 255)', 'rgb(12, 17, 28)'),
  '--dsw-alias-label-primary-inverted': pair('rgb(255, 255, 255)', 'rgb(24, 32, 48)'),
  '--dsw-alias-label-secondary': pair('rgb(78, 92, 118)', 'rgb(176, 188, 210)'),
  '--dsw-alias-label-tertiary': pair('rgb(110, 124, 150)', 'rgb(146, 159, 184)'),
  '--dsw-alias-label-caption': pair('rgb(140, 153, 176)', 'rgb(118, 130, 154)'),
  '--dsw-alias-label-dimmed': pair('rgb(198, 208, 226)', 'rgb(58, 70, 94)'),
  '--dsw-alias-link': pair('rgb(46, 92, 168)', 'rgb(158, 196, 244)'),

  // ── brand and buttons ───────────────────────────────────────────────────
  '--dsw-alias-brand-primary': pair('rgb(58, 104, 178)', 'rgb(150, 190, 240)'),
  '--dsw-alias-brand-primary-invert': pair('rgb(16, 23, 37)', 'rgb(244, 247, 253)'),
  '--dsw-alias-brand-primary-new-colorprimary-new-color': pair('rgb(72, 128, 208)', 'rgb(138, 180, 238)'),
  '--dsw-alias-brand-text': pair('rgb(30, 48, 82)', 'rgb(226, 236, 250)'),
  '--dsw-alias-button-primary-fill': pair('rgb(58, 104, 178)', 'rgb(150, 190, 240)'),
  '--dsw-alias-button-primary-hover': pair('rgb(44, 86, 154)', 'rgb(178, 210, 246)'),
  '--dsw-alias-button-primary-dimmed': pair('rgb(214, 226, 244)', 'rgb(40, 54, 78)'),
  '--dsw-alias-button-info-fill': pair('rgb(72, 128, 208)', 'rgb(140, 182, 240)'),
  '--dsw-alias-button-info-hover': pair('rgb(58, 108, 186)', 'rgb(164, 200, 246)'),
  '--dsw-alias-button-contrast-fill': pair('rgb(52, 66, 92)', 'rgb(226, 236, 250)'),
  '--dsw-alias-button-elevated-fill': pair('rgb(255, 255, 255)', 'rgb(34, 44, 65)'),
  '--dsw-alias-button-floating-fill': pair('rgb(255, 255, 255)', 'rgb(28, 37, 56)'),
  '--dsw-alias-button-floating-hover': pair('rgb(240, 245, 253)', 'rgb(36, 47, 69)'),
  '--dsw-alias-button-ghost-active-fill': pair('rgb(228, 236, 250)', 'rgb(38, 50, 72)'),
  '--dsw-alias-button-ghost-active-hover': pair('rgb(238, 244, 252)', 'rgb(32, 42, 62)'),
  '--dsw-alias-button-ghost-active-border': pair('rgb(150, 170, 200)', 'rgb(120, 140, 172)'),
  '--dsw-alias-button-tool-bar-fill': pair('rgba(72, 92, 124, 0.50)', 'rgba(96, 116, 148, 0.50)'),
  '--dsw-alias-button-tool-bar-fill-invisible': pair('rgba(31, 41, 58, 0.36)', 'rgba(12, 18, 30, 0.36)'),
  '--dsw-alias-button-tool-bar-hover': pair('rgba(72, 92, 124, 0.62)', 'rgba(112, 134, 168, 0.62)'),

  // ── borders ─────────────────────────────────────────────────────────────
  '--dsw-alias-border-l1': pair('rgba(40, 70, 120, 0.08)', 'rgba(180, 205, 245, 0.08)'),
  '--dsw-alias-border-l2': pair('rgba(40, 70, 120, 0.14)', 'rgba(180, 205, 245, 0.14)'),
  '--dsw-alias-border-l2-darkmode-thin': pair('rgba(40, 70, 120, 0.10)', 'rgba(180, 205, 245, 0.08)'),
  '--dsw-alias-border-l3': pair('rgba(40, 70, 120, 0.18)', 'rgba(180, 205, 245, 0.18)'),
  '--dsw-alias-border-l4': pair('rgba(40, 70, 120, 0.24)', 'rgba(180, 205, 245, 0.24)'),

  // ── interaction ─────────────────────────────────────────────────────────
  '--dsw-alias-interactive-bg-hover': pair('rgba(70, 120, 190, 0.07)', 'rgba(170, 205, 250, 0.09)'),
  '--dsw-alias-interactive-bg-hover-solid': pair('rgb(238, 244, 252)', 'rgb(32, 42, 62)'),
  '--dsw-alias-interactive-bg-hover-accent': pair('rgba(70, 120, 190, 0.16)', 'rgba(170, 205, 250, 0.22)'),
  '--dsw-alias-interactive-bg-active': pair('rgba(70, 120, 190, 0.12)', 'rgba(170, 205, 250, 0.15)'),

  // ── markdown and code ───────────────────────────────────────────────────
  '--dsw-alias-markdown-code-block': pair('rgb(240, 245, 253)', 'rgb(17, 23, 36)'),
  '--dsw-alias-markdown-code-block-banner': pair('rgb(232, 239, 250)', 'rgb(24, 31, 47)'),
  '--dsw-alias-markdown-inline-code': pair('rgb(232, 240, 252)', 'rgb(30, 40, 60)'),
  '--dsw-alias-markdown-placeholder': pair('rgb(238, 243, 251)', 'rgb(28, 36, 54)'),
  '--dsw-alias-markdown-tag': pair('rgb(235, 241, 251)', 'rgb(32, 42, 62)'),
  '--dsw-alias-markdown-citation': pair('rgb(230, 238, 250)', 'rgb(34, 44, 64)'),
  '--dsw-alias-markdown-code-segment-selected': pair('rgb(255, 255, 255)', 'rgb(38, 50, 72)'),
  '--dsw-alias-markdown-code-segment-unselected': pair('rgb(240, 245, 253)', 'rgb(26, 34, 51)'),

  // ── business accent (the theme's blue, not a status colour) ─────────────
  '--dsw-alias-state-business-primary': pair('rgb(58, 104, 178)', 'rgb(140, 182, 240)'),
  '--dsw-alias-state-business-tertiary': pair('rgb(226, 236, 250)', 'rgb(38, 50, 74)'),

  // ── scrollbars ──────────────────────────────────────────────────────────
  '--dsw-alias-scrollbar-bg-l1': pair('rgb(206, 216, 234)', 'rgb(52, 64, 88)'),
  '--dsw-alias-scrollbar-bg-l2': pair('rgb(206, 216, 234)', 'rgb(66, 80, 106)'),
  '--dsw-alias-scrollbar-hover-l1': pair('rgb(178, 192, 216)', 'rgb(78, 94, 124)'),
  '--dsw-alias-scrollbar-hover-l2': pair('rgb(178, 192, 216)', 'rgb(92, 110, 144)'),

  // ── floating feedback ───────────────────────────────────────────────────
  '--dsw-alias-toast-bg': pair('rgb(44, 56, 78)', 'rgb(38, 50, 72)'),
  '--dsw-alias-tooltip-bg': pair('rgb(38, 48, 68)', 'rgb(44, 56, 78)'),

  // ── the theme's own axes ────────────────────────────────────────────────
  //
  // Not design-system tokens: these are this theme's decoration values. They
  // ride the same override layer so a scheme switch reaches them with no
  // listener of ours, and so every one of them is one edit away from being
  // retuned.
  '--sak-ink-soft': pair('rgb(124, 147, 201)', 'rgb(159, 180, 220)'),
  '--sak-petal': pair('#F2CFDF', '#B98CA8'),
  '--sak-petal-pale': pair('#F7DCE8', '#C79EB8'),
  '--sak-leaf': pair('#C9D6EE', '#6E86AE'),
  '--sak-note': pair('#AFC2E4', '#7E96C4'),
  '--sak-star': pair('#C6D4EE', '#8AA2CC'),
  '--sak-sign': pair('rgba(124, 147, 201, 0.62)', 'rgba(159, 188, 232, 0.46)'),
  '--sak-halo': pair('rgba(226, 236, 250, 0.55)', 'rgba(58, 92, 150, 0.30)'),
  '--sak-halo-soft': pair('rgba(233, 241, 252, 0.50)', 'rgba(44, 74, 126, 0.26)'),
  '--sak-card-line': pair('rgba(214, 225, 244, 0.95)', 'rgba(96, 124, 168, 0.45)'),
  '--sak-portrait-o': pair('0.62', '0.42'),
  '--sak-portrait-o-full': pair('0.96', '0.78'),
  '--sak-particle-o': pair('0.88', '0.60'),
  '--sak-halo-o': pair('1', '0.72'),
  '--sak-font-hand': both(FONT_HAND),
  '--sak-font-poem': both(FONT_POEM),
}

/* ------------------------------------------------------------------ *
 * 2. The stylesheet
 * ------------------------------------------------------------------ */

/**
 * Two groups of rules, and nothing else:
 *
 *  - `.sak-backdrop` and its children — the artwork, placed against the same
 *    geometry the sakiko-chat template uses.
 *  - `.sak-chibi*` / `.sak-bubble` — 小祥, who stays in `shell.overlay` because
 *    she takes clicks.
 *
 * Plus nothing else. The shipped surfaces this plugin takes over are cleared by
 * an inline declaration from the plugin body, never by a selector here — React
 * rewrites the className of those elements and would wipe a class of ours.
 *
 * Placement uses two derived values so every chat-area decoration tracks the
 * conversation column: `--sak-x` is where that column starts and `--sak-w` is
 * how wide it is. Both follow `--sak-rail`, which the plugin republishes
 * whenever the sidebar is resized, expanded, or collapsed.
 */
const CSS = `
/*! dsh-theme-sakiko — backdrop and mascot. Every selector here belongs to this plugin. */

/* ---- the backdrop ------------------------------------------------------- */
.sak-backdrop{
  position:fixed; inset:0;
  z-index:-1;                 /* root stacking context: behind every in-flow box */
  pointer-events:none;
  overflow:hidden;
  /* No "contain" here on purpose. Paint containment on a full-viewport
     z-index:-1 layer with a masked child inside produced a stale composite:
     after the sidebar collapsed and expanded, the portrait stayed laid out,
     visible and unobstructed — and simply was not painted. The overflow rule
     already does the clipping that was the only thing containment bought. */
  --sak-x: var(--sak-rail, 280px);
  --sak-w: calc(100% - var(--sak-rail, 280px));
  --sak-head: 76px;           /* the conversation header's min-height */
}

/* Shipped surfaces the backdrop has taken over are cleared with an inline
   declaration from the plugin, not a class here: React rewrites their className
   and would wipe a class of ours. See takeOver() in the plugin body. */

/* Give the session title room beside the bow.
 *
 * The bow sits at the conversation column's left edge — the template's own
 * position — while the real header insets its content by only 20px, so the
 * title and the tabs start underneath the ribbon. The template's header
 * reserves 56px for exactly this reason; this is the same idea, applied to the
 * element that actually holds them.
 *
 * The conversation root carries the shell's own data-phase hook. The session
 * header is a <header> inside it — the slot that renders it adds a seat, so it
 * is not a direct child — and one rule is enough: no class name of ours, no
 * runtime measurement, no marker element. The composer's editable carries
 * data-phase too and holds no <header>, so it is unaffected. This is one of
 * only two rules in the sheet that select shipped markup, and it is
 * deliberately this narrow: a <header> anywhere else under the conversation
 * column would only pick up a harmless indent. */
[data-phase] header{
  padding-left:80px !important;
}

/* Drop the session list's bottom scroll fade.
 *
 * dsh-client-ui-workspace paints a 24px linear-gradient(transparent,
 * sidebar-fill) over the foot of the list so rows fade out as they scroll away.
 * With the backdrop underneath, that gradient is an opaque band lying across
 * the portrait for no reason the theme wants.
 *
 * Its class is a per-build hash, so this keys off the slot seat the list lives
 * in — a stable shell marker — and matches the element by the one thing that
 * identifies it: a class ending in _fade. Nothing else in that seat does. */
[data-slot="sidebar.workspaces"] [class$="_fade"]{
  display:none !important;
}

/* Drop the composer seat's own backdrop.
 *
 * dsh-client-ui-conversation paints the sticky seat under the composer with
 * linear-gradient(180deg, transparent 0, var(--dsw-alias-bg-base) 36px) — so
 * from 36px down it is an opaque band of the page colour, full width, sitting
 * across the foot of the transcript. It exists to fade messages out as they
 * scroll behind the composer, but it also cuts the bottom off the rose cluster,
 * which hangs below the viewport bottom by design. One rule, same trade as the
 * list fade above. */
[data-composer-seat]{
  background-image:none !important;
}

.sak-tint-base{
  position:absolute; inset:0;
  background:var(--dsw-alias-bg-base);
}
.sak-tint-side{
  position:absolute; left:0; top:0; bottom:0;
  width:var(--sak-rail, 280px);
  background:var(--dsw-specific-sidebar-fill);
}

/* ---- ambient corner light ---------------------------------------------- */
.sak-halo{
  position:absolute; inset:0;
  opacity:var(--sak-halo-o);
  background:
    radial-gradient(760px 460px at 92% 8%,  var(--sak-halo),      transparent 68%),
    radial-gradient(620px 420px at 99% 92%, var(--sak-halo-soft), transparent 70%),
    radial-gradient(560px 380px at 1% 98%,  var(--sak-halo),      transparent 72%),
    radial-gradient(480px 320px at 1% 4%,   var(--sak-halo-soft), transparent 74%);
}

/* ---- particle field ----------------------------------------------------- */
.sak-particles{
  position:absolute; inset:0;
  width:100%; height:100%;
  display:block;
  opacity:var(--sak-particle-o);
}

/* ---- sidebar portrait, caption and foot fade ---------------------------- */
/* Template: .side-art{left:0;right:0;bottom:34px;height:58%} with the quote and
   signature stacked above it. They are decoration now, so the session list
   simply reads over them. */
.sak-side{
  position:absolute;
  left:0;
  bottom:0;                    /* flush with the page, as the template has her */
  width:var(--sak-portrait-w, 280px);
  transition:opacity .25s ease, transform .28s ease;
}
/* At rail width she is taken off the edge by a transform, not by a zero width
   or a hidden display: resizing or hiding an image lets Chromium keep a stale
   composited layer, and the portrait then never paints again for the rest of
   the session. Sliding keeps her box — and therefore that layer — intact. */
.sak-backdrop[data-sak-narrow="true"] .sak-side{
  transform:translateX(-105%);
}
.sak-side img{
  display:block;
  width:auto; height:auto;
  max-width:100%;
  max-height:58vh;
  user-select:none; -webkit-user-drag:none;
}
/* Her head dissolves into the list. A plain gradient element rather than a
   mask-image on the image itself: a mask puts the image in its own composited
   layer, and that layer went stale after one sidebar collapse — she stayed laid
   out, visible and unobstructed, and simply stopped being painted. */
.sak-vignette{
  position:absolute; left:0; right:0; top:0;
  height:44%;
  background:linear-gradient(to bottom,
    var(--dsw-specific-sidebar-fill) 0%,
    color-mix(in srgb, var(--dsw-specific-sidebar-fill) 45%, transparent) 62%,
    transparent 100%);
  pointer-events:none;
}
/* Her feet dissolve into the sidebar floor, so the settings row always has a
   calm ground to sit on now that she reaches the bottom of the page. Painted
   after the portrait, unlike the head fade, which is inside her box. */
.sak-foot-fade{
  position:absolute; left:0; bottom:0;
  width:var(--sak-rail, 280px);
  height:var(--sak-foot-fade-h, 68px);
  background:linear-gradient(to top,
    var(--dsw-specific-sidebar-fill) 0%,
    color-mix(in srgb, var(--dsw-specific-sidebar-fill) 55%, transparent) 52%,
    transparent 100%);
  pointer-events:none;
}
/* The caption is a block of its own, sitting wholly ABOVE the portrait's box.
   It used to be two absolutely positioned lines, one of which sat inside the
   box and was washed out by the head fade painting over it. Keeping it outside
   the box means neither the image nor that gradient can reach it, and it
   mirrors the template, where both lines are ordinary flow and only the
   portrait is positioned. */
.sak-caption{
  position:absolute;
  left:0; right:0;
  bottom:calc(100% + 4px);
  display:flex; flex-direction:column; align-items:flex-end;
  padding-right:14px;
  gap:6px;
}
.sak-quote{
  margin:0;
  font-family:var(--sak-font-poem);
  font-size:12px; line-height:1.95;
  color:var(--sak-ink-soft);
  text-align:right;
  text-shadow:0 0 7px var(--dsw-alias-bg-base), 0 0 3px var(--dsw-alias-bg-base);
}
.sak-sign-side{
  margin-right:16px;
  font-family:var(--sak-font-hand);
  font-size:26px;
  line-height:1;
  color:var(--sak-sign);
  text-align:right;
  transform:rotate(-7deg);
  white-space:nowrap;
  text-shadow:0 0 9px var(--dsw-alias-bg-base);
}

/* ---- conversation header ------------------------------------------------ */
/* Template: .bow{left:8px;top:6px;width:58px} and .deco-right{right:26px;top:6px}
   with a 230px image, against a 78px header. The real header is 76px. */
.sak-bow{
  position:absolute;
  left:calc(var(--sak-x) + 8px); top:6px;
  width:58px; height:auto;
  transform:rotate(-9deg);
  filter:drop-shadow(0 2px 5px rgba(122,150,200,.22));
}
.sak-ribbon{
  position:absolute; right:26px; top:6px;
  width:230px; height:auto;
  opacity:.95;
}
.sak-sign-top{
  position:absolute;
  right:-6px; top:2px;
  font-family:var(--sak-font-hand);
  font-size:40px;
  line-height:1;
  color:var(--sak-sign);
  transform:rotate(-6deg);
  white-space:nowrap;
  text-shadow:0 0 9px var(--dsw-alias-bg-base);
}

/* ---- chat area ---------------------------------------------------------- */
/* Template: .poem-art{left:53%;top:150px;width:340px} inside .flow (below the
   header), and six static accents at fixed percentages of the same column. */
.sak-poem{
  position:absolute;
  left:calc(var(--sak-x) + var(--sak-w) * .53);
  top:calc(var(--sak-head) + 150px);
  width:340px; height:auto;
  opacity:.42;
}
.sak-accent{position:absolute}

/* ---- composer corner ---------------------------------------------------- */
/* Template: .rose-bl{left:-52px;bottom:-46px;width:350px;scaleX(-1)} against the
   composer. Anchored to the conversation column instead of the frame so that
   collapsing the sidebar moves the bouquet with the column and the composition
   around the input card is unchanged. */
.sak-roses{
  position:absolute;
  left:calc(var(--sak-x) - 52px);
  bottom:-46px;
  width:350px; height:auto;
  transform:scaleX(-1);
  opacity:.9;
}

/* ---- 小祥 (overlay layer) ----------------------------------------------- */
.sak-chibi{
  position:absolute;
  right:2px;
  bottom:-8px;
  width:150px;
  pointer-events:auto;
  cursor:pointer;
  outline:none;
}
.sak-chibi-bob{
  width:100%;
  transform-origin:50% 94%;
}
.sak-chibi-jelly{
  width:100%;
  transform-origin:50% 96%;
  /* No drop-shadow filter here. Filtering a subtree that also transforms made
     Chromium re-raster it on every frame; the shadow cost far more than it
     was worth. */
}
.sak-chibi-img{
  display:block; width:100%; height:auto;
  user-select:none; -webkit-user-drag:none;
  transform-origin:50% 96%;
}
.sak-chibi-heart{
  position:absolute; left:0; top:44px;
  width:17px; height:16px;
  color:#F0B6CE;
}
.sak-chibi-jelly.sak-duang{ animation:sak-jelly .78s cubic-bezier(.22,.9,.24,1) both }

/* Idle motion is hover/focus-only. The bob, sway and heart beat are three
   nested transform animations that used to run forever: at rest they kept a
   compositor pass and a GPU frame busy on every frame for a 150px decoration.
   Gating them on interaction leaves her in exactly the same spot and still
   lets her react when the pointer or keyboard is on her. The img used to
   list both sak-breathe and sak-sway, which both write transform; the
   later sway completely overrode breathe, so that animation was computed
   and discarded. Only sway remains. */
.sak-chibi:hover .sak-chibi-bob,
.sak-chibi:focus-visible .sak-chibi-bob{ animation:sak-bob 4.6s ease-in-out infinite }
.sak-chibi:hover .sak-chibi-img,
.sak-chibi:focus-visible .sak-chibi-img{ animation:sak-sway 5.4s ease-in-out infinite }
.sak-chibi:hover .sak-chibi-heart,
.sak-chibi:focus-visible .sak-chibi-heart{ animation:sak-pulse 3.2s ease-in-out infinite }

.sak-bubble{
  position:absolute;
  right:calc(100% - 12px);
  bottom:58%;
  max-width:190px;
  padding:6px 11px;
  background:var(--dsw-alias-bg-layer-1);
  border:1.5px solid var(--sak-card-line);
  border-radius:12px;
  font-size:11px; line-height:1.55;
  color:var(--sak-ink-soft);
  text-align:center;
  white-space:nowrap;
  box-shadow:0 4px 12px rgba(140,164,206,.18);
}
.sak-bubble::after{
  content:""; position:absolute; right:-5px; bottom:14px;
  width:9px; height:9px;
  background:var(--dsw-alias-bg-layer-1);
  border-right:1.5px solid var(--sak-card-line);
  border-bottom:1.5px solid var(--sak-card-line);
  transform:rotate(-45deg);
}
.sak-bubble[hidden]{display:none}

/* ---- keyframes ---------------------------------------------------------- */
@keyframes sak-bob{
  0%,100%{transform:translateY(0) rotate(0deg)}
  50%{transform:translateY(-7px) rotate(-1.2deg)}
}
@keyframes sak-sway{
  0%,100%{transform:rotate(0deg)}
  50%{transform:rotate(.9deg)}
}
@keyframes sak-jelly{
  0%{transform:scale(1,1)}
  14%{transform:scale(1.15,.86)}
  30%{transform:scale(.91,1.11)}
  46%{transform:scale(1.07,.95)}
  62%{transform:scale(.965,1.035)}
  78%{transform:scale(1.02,.985)}
  100%{transform:scale(1,1)}
}
@keyframes sak-pulse{
  0%,100%{transform:scale(1);opacity:.7}
  50%{transform:scale(1.18);opacity:1}
}

/* ---- the hero mark ------------------------------------------------------ */
.sak-hero{
  display:inline-flex; align-items:center; justify-content:center;
  filter:drop-shadow(0 3px 9px rgba(122,150,200,.30));
  transform:rotate(-6deg);
}
.sak-hero img{display:block; width:100%; height:100%; object-fit:contain}

/* ---- the settings page -------------------------------------------------- */
.sak-set{display:flex;flex-direction:column}
.sak-set-row{
  display:flex;align-items:center;gap:16px;
  border-bottom:.5px solid var(--dsw-alias-border-l2);
  padding:14px 0;
}
.sak-set-label{flex:1;min-width:0}
.sak-set-label b{
  display:block;font-weight:400;font-size:14px;line-height:22px;
  color:var(--dsw-alias-label-primary);
}
.sak-set-label span{
  display:block;font-size:12px;line-height:20px;
  color:var(--dsw-alias-label-tertiary);
}
.sak-set-seg{
  display:inline-flex;flex:none;
  border:.5px solid var(--dsw-alias-border-l4);
  border-radius:9px;overflow:hidden;
}
.sak-set-seg button{
  appearance:none;border:0;background:transparent;cursor:pointer;
  font:inherit;font-size:13px;line-height:20px;
  color:var(--dsw-alias-label-secondary);
  padding:5px 12px;
}
.sak-set-seg button + button{border-left:.5px solid var(--dsw-alias-border-l4)}
.sak-set-seg button[data-on="true"]{
  background:var(--dsw-alias-bg-module-platform);
  color:var(--dsw-alias-label-primary);
}
.sak-set-note{
  margin:14px 0 0;
  font-size:12px;line-height:20px;
  color:var(--dsw-alias-label-tertiary);
}
/* Which edits need a DSH restart — a note, not a control. An earlier version put
   a refresh button here; it could only ever fail before the host half was loaded,
   so it promised something it could not deliver. A reload is the honest answer. */
.sak-set-help{
  margin:18px 0 0;padding:12px 14px;
  border-radius:10px;
  background:var(--dsw-alias-bg-module-platform);
  box-shadow:inset 0 0 0 .5px var(--dsw-alias-border-l4);
  font-size:12px;line-height:20px;
  color:var(--dsw-alias-label-tertiary);
}
.sak-set-help h4{
  margin:0 0 6px;
  font-size:13px;line-height:20px;font-weight:600;
  color:var(--dsw-alias-label-primary);
}
.sak-set-help p{margin:0}
.sak-set-help p + p{margin-top:6px}
.sak-set-help-more{opacity:.75}

/* ---- motion and width preferences --------------------------------------- */
@media (prefers-reduced-motion: reduce){
  .sak-chibi-bob,.sak-chibi-img,.sak-chibi-heart{animation:none !important}
  .sak-particles{display:none}
}
/* A rail-width sidebar has nowhere to stand a portrait, and a very narrow
   window has nowhere for the chat-area art either. */
@media (max-width: 880px){
  .sak-side,.sak-poem{display:none}
}
`

/**
 * Register this package's stylesheet once.
 *
 * The `data-plugin` / `data-plugin-css` attributes are not decoration: the
 * client loader inventories owned style tags by them, which is how HMR and
 * unload reap the sheet with the module record.
 */
function installStyles() {
  if (typeof document === 'undefined') return
  const tagId = 'dsh-theme-sakiko/theme.css'
  if (document.querySelector('style[data-plugin-css=' + JSON.stringify(tagId) + ']') !== null) return
  const tag = document.createElement('style')
  tag.dataset.plugin = 'dsh-theme-sakiko'
  tag.dataset.pluginCss = tagId
  tag.textContent = CSS
  document.head.appendChild(tag)
}

/* ------------------------------------------------------------------ *
 * 3. Preferences
 * ------------------------------------------------------------------ */

/**
 * What the settings page toggles.
 *
 * `portrait` is a level rather than a switch because the sidebar portrait is
 * the one decoration that shares the column with real controls: `soft` lets the
 * session list read over her, `full` shows her properly, and `off` gives the
 * column back entirely.
 */
const PREF_KEY = 'dsh-theme-sakiko/prefs'
const DEFAULT_PREFS = {
  halo: true,
  particles: true,
  portrait: 'soft',
  corners: true,
  chibi: true,
}

/** @returns the stored preferences merged over the defaults. */
function loadPrefs() {
  try {
    const raw = window.localStorage.getItem(PREF_KEY)
    if (raw === null) return { ...DEFAULT_PREFS }
    const parsed = JSON.parse(raw)
    if (typeof parsed !== 'object' || parsed === null) return { ...DEFAULT_PREFS }
    return { ...DEFAULT_PREFS, ...parsed }
  } catch (error) {
    return { ...DEFAULT_PREFS }
  }
}

/** Live preference value plus its subscriber set — one module-level store. */
let prefs = loadPrefs()
const prefListeners = new Set()

/**
 * Merge one patch into the live preferences, persist, and notify.
 * @param patch - the preference fields to change.
 */
function setPrefs(patch) {
  prefs = { ...prefs, ...patch }
  try {
    window.localStorage.setItem(PREF_KEY, JSON.stringify(prefs))
  } catch (error) {
    /* A browser refusing storage must not break the settings page. */
  }
  for (const listener of prefListeners) listener(prefs)
}

/**
 * Subscribe a component to the preference store.
 * @returns the current preferences and the writer.
 */
function usePrefs() {
  const [value, setValue] = React.useState(prefs)
  React.useEffect(() => {
    prefListeners.add(setValue)
    setValue(prefs)
    return () => prefListeners.delete(setValue)
  }, [])
  return [value, setPrefs]
}

/* ------------------------------------------------------------------ *
 * 4. Measuring the app
 * ------------------------------------------------------------------ */

/** The declaration this plugin puts on the shipped surfaces it takes over. */
const CLEAR_PROPERTY = 'background-color'
/** Its value, applied as an inline `!important` so nothing shipped outranks it. */
const CLEAR_VALUE = 'transparent'

/**
 * Read a token's value as the presenter wrote it.
 * @param name - the custom property name.
 * @returns the trimmed value, or '' when unreadable.
 */
function readToken(name) {
  try {
    return getComputedStyle(document.body).getPropertyValue(name).trim()
  } catch (error) {
    return ''
  }
}

/**
 * The app frame.
 *
 * `data-shell-overlay` is a deliberate hook on the overlay layer
 * (`@deepseek-ai/dsh-client-ui-layout`), so this needs no class-name guessing:
 * the frame is that layer's parent.
 * @returns the frame element, or null before the shell has rendered.
 */
function findFrame() {
  const layer = document.querySelector('[data-shell-overlay]')
  return layer === null ? null : layer.parentElement
}

/**
 * Find the sidebar column: the tallest full-height box flush with the left
 * edge whose background is exactly `--dsw-specific-sidebar-fill`.
 *
 * The lookup is by *token*, not by class name. Class names in this app are
 * per-build hashes; the token is a published contract, so this keeps working
 * across versions.
 *
 * The full scan is only paid once: a caller that already knows the element
 * passes it back and only the width is re-read, which keeps a window resize
 * drag from re-querying the whole document every frame.
 *
 * @param cached - the element from a previous call, if any.
 * @returns the column and its width, or `{ element: null, width: 0 }`.
 */
function findSidebar(cached) {
  if (cached !== null && cached !== undefined && cached.isConnected) {
    return { element: cached, width: cached.getBoundingClientRect().width }
  }
  const expect = readToken('--dsw-specific-sidebar-fill')
  if (expect === '') return { element: null, width: 0 }
  const frameHeight = window.innerHeight
  let best = null
  let bestWidth = 0
  for (const el of document.querySelectorAll('div,aside,nav,section')) {
    const rect = el.getBoundingClientRect()
    if (rect.left > 4 || rect.width < 40 || rect.width > 560) continue
    if (rect.height < frameHeight * 0.7) continue
    let bg = ''
    try {
      bg = getComputedStyle(el).backgroundColor
    } catch (error) {
      continue
    }
    if (bg !== expect) continue
    if (rect.width > bestWidth) {
      best = el
      bestWidth = rect.width
    }
  }
  return { element: best, width: best === null ? 0 : bestWidth }
}

/**
 * Clear one shipped surface so the backdrop shows through it.
 *
 * This is an inline declaration rather than a class on purpose. React owns the
 * `className` of these elements — the sidebar root literally rewrites it when
 * you collapse the sidebar, swapping in its `collapsed` class — so a class of
 * ours is silently wiped on the next render. The element then stays in the
 * "already taken over" set while being opaque again, which is exactly how the
 * portrait disappeared for good after one collapse.
 *
 * Inline styles survive that, and an inline `!important` outranks every author
 * rule, layered or not.
 *
 * @param el - the element to clear.
 */
function takeOver(el) {
  el.style.setProperty(CLEAR_PROPERTY, CLEAR_VALUE, 'important')
}

/**
 * Hand the app's base surfaces over to the backdrop.
 *
 * A qualifying box is one the app uses as *background*: it spans most of the
 * frame's height, it is a column rather than a chip, it is painted with one of
 * the two published surface tokens, and it is part of the static layout rather
 * than a panel or an overlay. That last test is what keeps dialogs, drawers,
 * menus, tool cards and the composer out of it — they keep their own opaque
 * surfaces and nothing changes for them.
 *
 * Identification is by computed style against published tokens, never by class
 * name. An already-tagged box is skipped, because tagging it cleared the very
 * value the test looks for.
 *
 * The short walk reaches every column the old shell drew. The conversation
 * root has since moved behind the `main` / `main.conversation` slot seats —
 * `display: contents` anchors that add DOM depth, not boxes — so it is checked
 * separately by its own `data-phase` hook below.
 *
 * @param frame - the app frame element.
 * @param tagged - the live set of elements this plugin has taken over.
 * @returns how many surfaces are tagged in total.
 */
function tagSurfaces(frame, tagged) {
  const base = readToken('--dsw-alias-bg-base')
  const side = readToken('--dsw-specific-sidebar-fill')
  if (base === '' || side === '') return tagged.size

  const minHeight = window.innerHeight * 0.6
  /* 40px, not a column-ish 140: the sidebar collapses to a 56px rail and must
     still be taken over, or the rail would flash its own opaque fill over the
     backdrop while it animates. */
  const minWidth = 40

  const consider = (el) => {
    if (el === null || el === document.body || el === document.documentElement) return
    if (tagged.has(el) || el.classList.contains('sak-backdrop')) return
    let rect
    let style
    try {
      rect = el.getBoundingClientRect()
      if (rect.height < minHeight || rect.width < minWidth) return
      style = getComputedStyle(el)
    } catch (error) {
      return
    }
    /* A panel or an overlay is not the app's background, even when it fills
       the frame — clearing one would put petals behind a dialog. */
    /* A panel or an overlay is not the app's background, even when it fills
       the frame — clearing one would put petals behind a dialog. */
    if (style.position === 'fixed' || style.position === 'absolute') return
    /* Read the paint once, into a string. `getComputedStyle` hands back a *live*
       declaration, so re-reading after `takeOver` would see the transparent value
       this function just wrote and conclude the surface was never a match. */
    const paint = style.backgroundColor
    if (paint !== base && paint !== side) return
    takeOver(el)
    tagged.add(el)
  }

  /* Anything above the frame that paints a background would cover the backdrop. */
  for (let el = frame; el !== null && el !== document.body; el = el.parentElement) consider(el)

  /* The layout's own columns are three levels deep at most; four is generous
     and keeps this off the transcript's node count. */
  const queue = [[frame, 0]]
  let visited = 0
  while (queue.length > 0 && visited < 250) {
    const [el, depth] = queue.shift()
    if (depth >= 4) continue
    for (const child of el.children) {
      visited += 1
      consider(child)
      queue.push([child, depth + 1])
    }
  }

  /* The conversation column's own base fill is no longer inside that walk.
     DSH puts the `main` and `main.conversation` slot seats between the column
     and the conversation root; both are `display: contents` wrappers, so the
     root now sits at DOM depth 5 even though it still looks three boxes deep.
     Without clearing this surface the chat column covers the backdrop with an
     opaque `--dsw-alias-bg-base` while the global pages (which are nearer the
     frame) stay themed.
     `data-phase` is the root's stable hook — the header indent rule above
     already depends on it. `consider` still applies every qualification
     (full height, token paint, in flow), so the composer editor, the only
     other `data-phase` element, is left untouched. Looking this up directly
     avoids walking the transcript just to shave one more level off the depth
     limit. */
  for (const el of frame.querySelectorAll('[data-phase]')) {
    consider(el)
  }
  return tagged.size
}

/* ------------------------------------------------------------------ *
 * 5. Particle field
 * ------------------------------------------------------------------ */

/** Gravity, px/s². */
const GRAVITY = 26
/** Radius of the pointer's own wind, px. */
const CURSOR_R = 110
/** Hard cap on the pointer's near-field wind strength. */
const CURSOR_MAX = 400
/** Hard cap on the global residue — this is what keeps distant motes still. */
const FIELD_MAX = 70
/** The particle canvas renders at most this device-pixel ratio. */
const CANVAS_DPR = 1
/** Ambient motes need motion, not 60Hz: this is the most frames drawn a second. */
const PARTICLE_FPS = 30
/** Frame budget for the cap above, ms. */
const PARTICLE_FRAME_MS = 1000 / PARTICLE_FPS

/** Spawn target by viewport width. Kept sparse: this is ambience, not weather. */
function particleTarget(width) {
  if (width < 720) return 12
  if (width < 1100) return 20
  return 30
}

/**
 * Particle species, ported from the template's `KINDS`.
 *
 * `windK` is how much of the wind each mote takes, `drag` how quickly it sheds
 * velocity (low drag = fluffier, drifts further), `vy0` its natural fall speed,
 * and `spin` its base rotation rate.
 */
const KINDS = [
  { kind: 'sprite', weight: 26, w: 18, h: 22, windK: 1.15, drag: 1.6, vy0: 26, spin: 4.0 },
  { kind: 'note', weight: 10, w: 15, h: 21, windK: 1.10, drag: 1.7, vy0: 27, spin: 3.4 },
  { kind: 'petal', weight: 24, w: 22, h: 15, windK: 1.55, drag: 0.85, vy0: 17, spin: 2.2 },
  { kind: 'petal', weight: 14, w: 17, h: 11, windK: 1.70, drag: 0.70, vy0: 14, spin: 2.0 },
  { kind: 'leaf', weight: 12, w: 20, h: 12, windK: 1.35, drag: 1.05, vy0: 20, spin: 2.6 },
  { kind: 'star', weight: 10, w: 12, h: 12, windK: 1.80, drag: 0.55, vy0: 13, spin: 1.6 },
]

/** Weighted species pool. */
const POOL = []
for (const k of KINDS) for (let i = 0; i < k.weight; i += 1) POOL.push(k)

const rand = (a, b) => a + Math.random() * (b - a)
const pick = (arr) => arr[(Math.random() * arr.length) | 0]

/**
 * Vector shapes copied from the template's SVG symbol library, each with the
 * viewBox it was authored in, so the canvas motes are the same shapes as the
 * reference art rather than approximations.
 */
const PATHS = {
  petal: ['M1 10C6 1 22-2 28.6 6.6 24 17 8 20 1 10z', 30, 20],
  leaf: ['M1 8C7 1 21 0 27 7 21 15 7 15 1 8z', 28, 16],
  star: ['M12 1.5c.9 5.3 4.2 8.6 10.5 10.5-6.3 1.9-9.6 5.2-10.5 10.5-.9-5.3-4.2-8.6-10.5-10.5C7.8 10.1 11.1 6.8 12 1.5z', 24, 24],
}

/** Lazily built `Path2D` cache — one per shape, built on first use. */
const shapeCache = new Map()

/** @returns the cached `Path2D` for a named shape. */
function shapeOf(name) {
  let path = shapeCache.get(name)
  if (path === undefined) {
    path = new Path2D(PATHS[name][0])
    shapeCache.set(name, path)
  }
  return path
}

/**
 * Read the composed palette for the active colour scheme.
 *
 * `ctx.theme.getTheme().active.tokens` is already the composed snapshot with
 * every `{ light, dark }` pair resolved for the scheme in force, so the canvas
 * needs neither `getComputedStyle` nor scheme detection of its own.
 * @param ctx - the client context.
 * @returns the decoration colours the canvas draws with.
 */
function readPalette(ctx) {
  const fallback = {
    petal: '#F2CFDF',
    petalPale: '#F7DCE8',
    leaf: '#C9D6EE',
    star: '#C6D4EE',
    note: '#AFC2E4',
  }
  try {
    const tokens = ctx.theme.getTheme().active.tokens
    return {
      petal: tokens['--sak-petal'] || fallback.petal,
      petalPale: tokens['--sak-petal-pale'] || fallback.petalPale,
      leaf: tokens['--sak-leaf'] || fallback.leaf,
      star: tokens['--sak-star'] || fallback.star,
      note: tokens['--sak-note'] || fallback.note,
    }
  } catch (error) {
    return fallback
  }
}

/**
 * Draw one mote in its own source units; the caller has already translated,
 * rotated, and scaled the context to the mote's box.
 * @param g - the 2D context.
 * @param p - the mote.
 * @param sprite - the decoded note-cluster sprite, or null while it loads.
 */
function drawMote(g, p, sprite) {
  const k = p.k
  g.fillStyle = p.color
  if (k.kind === 'sprite') {
    if (sprite !== null) g.drawImage(sprite, -k.w / 2, -k.h / 2, k.w, k.h)
    return
  }
  if (k.kind === 'note') {
    /* Eighth note: rotated head, stem, flag. */
    const s = k.w / 22
    g.save()
    g.scale(s, s)
    g.beginPath()
    g.ellipse(6.5, 23, 6, 4.6, (-20 * Math.PI) / 180, 0, Math.PI * 2)
    g.fill()
    g.strokeStyle = p.color
    g.lineWidth = 2.4
    g.lineCap = 'round'
    g.beginPath()
    g.moveTo(12, 22)
    g.lineTo(12, 3)
    g.stroke()
    g.beginPath()
    g.moveTo(12, 3)
    g.bezierCurveTo(16, 4.5, 19, 7, 20, 11)
    g.bezierCurveTo(17, 9, 14.4, 8.2, 12, 8.6)
    g.closePath()
    g.fill()
    g.restore()
    return
  }
  const [, vw, vh] = PATHS[k.kind]
  const s = Math.min(k.w / vw, k.h / vh)
  g.save()
  g.scale(s, s)
  g.translate(-vw / 2, -vh / 2)
  g.fill(shapeOf(k.kind))
  g.restore()
}

/**
 * The live particle field.
 *
 * Force-based, not velocity-target-based:
 * `a = gravity + wind·windK + turbulence − v·drag`. Wind is a *strength* field,
 * so a mote's fall speed is never hijacked by the pointer — the failure mode
 * that made the template's first two attempts feel sticky. Two fields stay
 * separate: `cursorWind` acts only within `CURSOR_R` of the pointer, and
 * `windField` is a heavily damped, hard-capped global residue that supplies the
 * afterglow without letting distant motes react.
 *
 * @param ctx - the client context, for the active palette.
 * @param canvas - the canvas element to draw into.
 * @returns `{ setEnabled, dispose }` — the preference switches the loop on and
 *   off, so a disabled particle field costs no animation frames at all.
 */
function createParticleField(ctx, canvas) {
  const g = canvas.getContext('2d')
  if (g === null) return { setEnabled() {}, dispose() {} }

  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches
  let palette = readPalette(ctx)
  const motes = []
  let sprite = null
  let width = 0
  let height = 0
  let raf = 0
  let last = performance.now()
  /** The preference is the gate: no enabled field, no animation frames. */
  let enabled = false

  const wind = {
    field: { x: 0, y: 0 },
    cursor: { x: 0, y: 0 },
    lastX: null,
    lastY: null,
    lastT: 0,
    level: 0,
  }

  /* The sprite sheet draws as one glyph, exactly as the template renders it. */
  const sheet = new Image()
  sheet.onload = () => {
    sprite = sheet
  }
  sheet.src = ASSETS['deco-notes']

  /** Build one mote. */
  const spawn = (initial) => {
    const k = pick(POOL)
    const colors = {
      petal: [palette.petal, palette.petalPale],
      leaf: [palette.leaf],
      star: [palette.star],
      note: [palette.note],
      sprite: ['#ffffff'],
    }[k.kind]
    return {
      k,
      color: pick(colors),
      vx: rand(-4, 4),
      vy: rand(k.vy0 * 0.8, k.vy0 * 1.25),
      rot: rand(0, 360),
      spinV: k.spin * rand(0.4, 1) * (Math.random() < 0.5 ? -1 : 1),
      windK: k.windK * rand(0.85, 1.15),
      drag: k.drag * rand(0.85, 1.15),
      turbA: rand(6, 22),
      turbF: rand(0.35, 0.85),
      turbP: rand(0, Math.PI * 2),
      x: rand(0, width),
      y: initial ? rand(-height * 0.3, height * 0.35) : rand(-90, -20),
      scale: rand(0.7, 1.15),
      rest: 0,
      state: 'fall',
    }
  }

  /** Fit the backing store to the frame and top up the field. */
  const resize = () => {
    width = canvas.clientWidth
    height = canvas.clientHeight
    const dpr = Math.min(window.devicePixelRatio || 1, CANVAS_DPR)
    canvas.width = Math.max(1, Math.round(width * dpr))
    canvas.height = Math.max(1, Math.round(height * dpr))
    g.setTransform(dpr, 0, 0, dpr, 0, 0)
    const want = reduce ? 0 : particleTarget(width)
    while (motes.length > want) motes.pop()
    while (motes.length < want) motes.push(spawn(true))
  }

  /** Advance and draw one frame. */
  const frame = (now) => {
    raf = 0
    if (!enabled || document.hidden || reduce) return
    /* rAF still ticks at the display's rate; most ticks just carry the loop
       forward without touching the canvas. 30 Hz is plenty for slowly falling
       petals and halves the fill cost. */
    if (now - last < PARTICLE_FRAME_MS - 1) {
      raf = window.requestAnimationFrame(frame)
      return
    }
    const dt = Math.min((now - last) / 1000, 0.05)
    last = now

    const dField = Math.pow(0.02, dt)
    const dCursor = Math.pow(0.12, dt)
    wind.field.x *= dField
    wind.field.y *= dField
    wind.cursor.x *= dCursor
    wind.cursor.y *= dCursor
    wind.level = Math.hypot(wind.cursor.x, wind.cursor.y)

    g.clearRect(0, 0, width, height)

    for (let i = motes.length - 1; i >= 0; i -= 1) {
      const p = motes[i]
      let wx = wind.field.x
      let wy = wind.field.y
      if (wind.lastX !== null) {
        const dx = p.x - wind.lastX
        const dy = p.y - wind.lastY
        const d2 = dx * dx + dy * dy
        if (d2 < CURSOR_R * CURSOR_R) {
          const f = 1 - Math.sqrt(d2) / CURSOR_R
          wx += wind.cursor.x * f
          wy += wind.cursor.y * f * 0.6
        }
      }
      p.turbP += p.turbF * dt
      const turbX = Math.cos(p.turbP) * p.turbA
      const turbY = Math.sin(p.turbP * 0.7) * p.turbA * 0.5

      if (p.state === 'fall') {
        p.vx += (wx * p.windK + turbX - p.vx * p.drag) * dt
        p.vy += (GRAVITY + wy * p.windK * 0.55 + turbY - p.vy * p.drag) * dt
        p.x += p.vx * dt
        p.y += p.vy * dt
        p.rot += (p.spinV * (0.5 + Math.abs(wx) / 100) + p.vx * 0.55) * dt
        p.spinV *= Math.pow(0.55, dt)
        if (p.x < -40) p.x = width + 30
        if (p.x > width + 40) p.x = -30
        if (p.y > height - 26) {
          p.state = 'rest'
          p.rest = 0
          p.y = height - rand(6, 26)
          p.vy *= 0.2
        }
      } else {
        p.vx += (wx * p.windK * 0.5 - p.vx * 3.4) * dt
        p.vy += (wy * 0.3 - p.vy * 3.4) * dt * 0.4
        p.x += p.vx * dt
        p.y += p.vy * dt * 0.3
        p.rot += p.vx * 0.35 * dt
        p.rest += dt
        /* A mote resting on the floor fades and is recycled, so the field
           never silts up along the bottom edge. */
        if (p.rest > 3.4) {
          motes.splice(i, 1)
          motes.push(spawn(false))
          continue
        }
      }

      const fade = p.state === 'rest' ? Math.max(0, 1 - Math.max(0, p.rest - 2.2) / 1.2) : 1
      if (fade <= 0) continue
      g.save()
      g.globalAlpha = fade
      g.translate(p.x, p.y)
      g.rotate((p.rot * Math.PI) / 180)
      g.scale(p.scale, p.scale)
      drawMote(g, p, sprite)
      g.restore()
    }

    /* Wind streaks: the pointer's wind made visible, only while it is strong. */
    if (wind.level > 200) {
      const strength = Math.min(1, (wind.level - 200) / 260)
      const len = Math.min(150, 30 + wind.level * 0.28)
      const cx = rand(0.12, 0.9) * width
      const cy = rand(0.1, 0.92) * height
      const grad = g.createLinearGradient(-len / 2, 0, len / 2, 0)
      grad.addColorStop(0, 'rgba(255,255,255,0)')
      grad.addColorStop(0.5, 'rgba(255,255,255,' + (0.7 * strength).toFixed(3) + ')')
      grad.addColorStop(1, 'rgba(255,255,255,0)')
      g.save()
      g.translate(cx, cy)
      g.rotate(Math.atan2(wind.cursor.y, wind.cursor.x))
      g.fillStyle = grad
      g.fillRect(-len / 2, -0.75, len, 1.5)
      g.restore()
    }

    if (enabled && !reduce && !document.hidden) raf = window.requestAnimationFrame(frame)
  }

  /** Start drawing if the preference is on, the page is visible and motion is allowed. */
  const start = () => {
    if (!enabled || reduce || document.hidden || raf !== 0) return
    last = performance.now()
    raf = window.requestAnimationFrame(frame)
  }
  /** Stop drawing, keeping the motes so re-enabling resumes in place. */
  const stop = () => {
    if (raf === 0) return
    window.cancelAnimationFrame(raf)
    raf = 0
  }

  /** Pointer velocity feeds the near field, and only 6% of it the far field. */
  const onMove = (event) => {
    const now = performance.now()
    if (wind.lastX !== null) {
      const dt = Math.max((now - wind.lastT) / 1000, 0.008)
      const vx = (event.clientX - wind.lastX) / dt
      const vy = (event.clientY - wind.lastY) / dt
      wind.cursor.x += vx * 0.085
      wind.cursor.y += vy * 0.05
      const cm = Math.hypot(wind.cursor.x, wind.cursor.y)
      if (cm > CURSOR_MAX) {
        wind.cursor.x *= CURSOR_MAX / cm
        wind.cursor.y *= CURSOR_MAX / cm
      }
      wind.field.x += vx * 0.005
      wind.field.y += vy * 0.004
      const fm = Math.hypot(wind.field.x, wind.field.y)
      if (fm > FIELD_MAX) {
        wind.field.x *= FIELD_MAX / fm
        wind.field.y *= FIELD_MAX / fm
      }
    }
    wind.lastX = event.clientX
    wind.lastY = event.clientY
    wind.lastT = now
  }
  const onOut = (event) => {
    if (event.relatedTarget === null) {
      wind.lastX = null
      wind.lastY = null
    }
  }
  /** Resuming after a hidden tab must not integrate one enormous frame. */
  const onVisible = () => {
    if (document.hidden) {
      stop()
      return
    }
    last = performance.now()
    start()
  }
  /** A scheme switch changes the mote colours, so the field is re-read. */
  const onTheme = () => {
    palette = readPalette(ctx)
    for (const p of motes) {
      p.color = {
        petal: pick([palette.petal, palette.petalPale]),
        leaf: palette.leaf,
        star: palette.star,
        note: palette.note,
        sprite: '#ffffff',
      }[p.k.kind]
    }
  }

  resize()
  window.addEventListener('resize', resize)
  window.addEventListener('mousemove', onMove, { passive: true })
  window.addEventListener('mouseout', onOut)
  document.addEventListener('visibilitychange', onVisible)
  const offTheme = ctx.on('theme/change', onTheme)
  /* The caller starts and stops the loop from the preference: no frames are
     scheduled until setEnabled(true), and turning the preference off cancels
     the one in flight. */
  return {
    setEnabled(value) {
      if (value === enabled) return
      enabled = value
      if (enabled) {
        resize()
        start()
      } else {
        stop()
      }
    },
    dispose() {
      stop()
      window.removeEventListener('resize', resize)
      window.removeEventListener('mousemove', onMove)
      window.removeEventListener('mouseout', onOut)
      document.removeEventListener('visibilitychange', onVisible)
      offTheme()
    },
  }
}

/* ------------------------------------------------------------------ *
 * 6. The backdrop
 * ------------------------------------------------------------------ */

/** Portrait variants, one shown per load. */
const SIDE_ART = ['side-sakiko-1', 'side-sakiko-2', 'side-sakiko-3']
/** Remembers the last portrait so a reload never repeats it. */
const SIDE_ART_KEY = 'dsh-theme-sakiko/side-art'
/** Remembers the last poem for the same reason. */
const QUOTE_KEY = 'dsh-theme-sakiko/quote'

/**
 * The built-in poem library.
 *
 * `poems.json` beside the package is the editable copy and the real source of
 * truth; `tools/build.mjs` inlines it here so the theme still has poems when no
 * host half supplies them. Edit the JSON and reload the page — the host injects
 * the file fresh on every index render, so no rebuild is needed for that.
 */
const QUOTES = __SAKIKO_POEMS__

/** Longest poem rendered, in lines. */
const QUOTE_MAX_LINES = 4

/**
 * Pick an index that differs from the previous one.
 *
 * Shared by the portrait and the poem: the last choice is remembered per key, so
 * two reloads in a row never show the same thing.
 *
 * @param key - the storage key remembering this choice.
 * @param length - how many options there are.
 * @returns the chosen index.
 */
function pickVaried(key, length) {
  if (length <= 1) return 0
  let last = null
  try {
    last = window.localStorage.getItem(key)
  } catch (error) { /* storage is optional */ }
  let index = Math.floor(Math.random() * length)
  if (last !== null && String(index) === last) {
    index = (index + 1 + Math.floor(Math.random() * (length - 1))) % length
  }
  try {
    window.localStorage.setItem(key, String(index))
  } catch (error) { /* storage is optional */ }
  return index
}

/**
 * The poems to choose from: whatever the host injected, else the built-in set.
 *
 * The injected library is re-validated here rather than trusted, so a hand-edited
 * `poems.json` that slips something odd past the host half cannot break the page.
 *
 * @returns one or more poems, each an array of lines.
 */
function readQuotes() {
  const injected = window.__SAKIKO_POEMS__
  if (Array.isArray(injected)) {
    const valid = injected.filter((poem) => validPoem(poem))
    if (valid.length > 0) return valid
  }
  return QUOTES
}

/** @returns whether one entry is a poem this theme can draw. */
function validPoem(poem) {
  return Array.isArray(poem)
    && poem.length >= 1 && poem.length <= QUOTE_MAX_LINES
    && poem.every((line) => typeof line === 'string' && line.trim() !== '')
}

/**
 * Where the portraits and 小祥 come from this load.
 *
 * A `gallery/` folder served by the host half wins, and however many portraits it
 * holds is however many the theme rotates through. The artwork inlined at build
 * time is the fallback, so a host that has not been restarted — or has no gallery
 * at all — still draws her.
 *
 * @returns `{ portraits: string[], chibi: string }`, all ready to use as `src`.
 */
function readArtwork() {
  const inlined = {
    portraits: SIDE_ART.map((id) => ASSETS[id]),
    chibi: ASSETS['chibi-sakiko'],
  }
  const manifest = window.__SAKIKO_GALLERY__
  if (manifest === null || typeof manifest !== 'object') return inlined
  const base = typeof manifest.base === 'string' ? manifest.base : null
  if (base === null) return inlined
  const portraits = (Array.isArray(manifest.portraits) ? manifest.portraits : [])
    .filter((name) => typeof name === 'string' && name !== '')
    .map((name) => base + encodeURIComponent(name))
  return {
    portraits: portraits.length > 0 ? portraits : inlined.portraits,
    chibi: typeof manifest.chibi === 'string' && manifest.chibi !== ''
      ? base + encodeURIComponent(manifest.chibi)
      : inlined.chibi,
  }
}

/**
 * The poem library and the artwork for this page, resolved once.
 *
 * The host half hands both over in the page's index response, so they are read
 * here rather than watched. Reloading the page is what picks up an edited
 * `poems.json` or a new file in `gallery/` — there is no live refresh, and the
 * settings page says so.
 */
const POEMS = readQuotes()
const ARTWORK = readArtwork()

/**
 * Fill the poem element with one poem's lines.
 * @param element - the `<p class="sak-quote">`.
 * @param lines - the poem.
 */
function renderVerse(element, lines) {
  element.textContent = ''
  lines.forEach((line, index) => {
    if (index > 0) element.appendChild(document.createElement('br'))
    element.appendChild(document.createTextNode(line))
  })
}

/** Width at or below which the sidebar counts as collapsed to its rail. */
const RAIL_COLLAPSED = 80

/**
 * The template's six static accents, copied from `.deco-layer` in index.html.
 *
 * `left` is a fraction of the conversation column and `top` is px below the
 * conversation header, which is how the template positions them inside `.flow`.
 * `paths` entries are `[d, mode]` where mode is `fill` or `stroke`.
 */
const ACCENTS = [
  { left: 0.29, top: 430, w: 22, h: 15, color: '--sak-petal', paths: [['M1 10C6 1 22-2 28.6 6.6 24 17 8 20 1 10z', 'fill']], box: '0 0 30 20' },
  { left: 0.38, top: 556, w: 20, h: 14, color: '--sak-petal', paths: [['M1 10C6 1 22-2 28.6 6.6 24 17 8 20 1 10z', 'fill']], box: '0 0 30 20' },
  { left: 0.26, top: 512, w: 12, h: 12, color: '--sak-star', opacity: 0.7, paths: [['M12 1.5c.9 5.3 4.2 8.6 10.5 10.5-6.3 1.9-9.6 5.2-10.5 10.5-.9-5.3-4.2-8.6-10.5-10.5C7.8 10.1 11.1 6.8 12 1.5z', 'fill']], box: '0 0 24 24' },
  { left: 0.62, top: 556, w: 17, h: 24, color: '--sak-note', opacity: 0.6, paths: [['M6.5 23m-6 0a6 4.6 -20 1 0 12 0a6 4.6 -20 1 0 -12 0', 'fill'], ['M12 22V3', 'stroke'], ['M12 3c4 1.5 7 4 8 8-3-2-5.6-2.8-8-2.4', 'fill']], box: '0 0 22 30' },
  { left: 0.34, top: 228, w: 14, h: 20, color: '--sak-star', opacity: 0.55, paths: [['M6.5 23m-6 0a6 4.6 -20 1 0 12 0a6 4.6 -20 1 0 -12 0', 'fill'], ['M12 22V3', 'stroke'], ['M12 3c4 1.5 7 4 8 8-3-2-5.6-2.8-8-2.4', 'fill']], box: '0 0 22 30' },
  {
    left: 0.70, top: 520, w: 19, h: 52, color: '--sak-star', opacity: 0.55, box: '0 0 40 110',
    paths: [
      ['M22 8c0 26-1 52-1 74 0 8-2 16-9 18-6 2-11-3-10-9 1-6 7-9 12-6 5 3 6 10 4 16-2 7-8 12-15 12', 'stroke'],
      ['M21 4c6 0 9 5 9 11 0 8-6 15-13 21', 'stroke'],
      ['M21 40c6 3 10 9 10 16', 'stroke'],
    ],
  },
]

/**
 * Build one element.
 * @param tag - the tag name.
 * @param className - the class to set.
 * @param props - extra attributes or styles.
 * @returns the element.
 */
function make(tag, className, props) {
  const el = document.createElement(tag)
  if (className !== undefined) el.className = className
  for (const [name, value] of Object.entries(props ?? {})) {
    if (name === 'style') Object.assign(el.style, value)
    else if (name === 'src') el.src = value
    else el.setAttribute(name, String(value))
  }
  return el
}

/**
 * The decoration backdrop.
 *
 * Appended to `document.body` with `z-index: -1`, so it is the app's real
 * bottom layer: every column, card, dialog and control paints over it and none
 * of them can be covered by it. The app's own base surfaces are cleared and
 * repainted here, underneath the artwork, so the room looks the same as it
 * always did — with the art showing through it instead of on top of it.
 *
 * @param ctx - the client context, for the token reader and the theme events.
 * @returns a disposer that removes the element, the tags, and every observer.
 */
function createBackdrop(ctx) {
  const state = { narrow: false, tagged: new Set(), disposed: false }
  const disposers = []

  const root = make('div', 'sak-backdrop', { 'data-sakiko': 'backdrop', 'aria-hidden': 'true' })

  /* Tints first: the two surfaces taken over from the app, repainted here so
     the artwork can sit between them and the content. */
  const halo = make('div', 'sak-halo')
  root.appendChild(make('div', 'sak-tint-base'))
  root.appendChild(make('div', 'sak-tint-side'))
  root.appendChild(halo)

  const canvas = make('canvas', 'sak-particles')
  canvas.setAttribute('aria-hidden', 'true')
  root.appendChild(canvas)

  /* ---- corner artwork (template .topbar / .deco-layer) ----
     Appended before the portrait below: the theme keeps the bouquet UNDER her,
     so she is the last thing painted and the flowers read as being behind her
     rather than across her. */
  const corners = [
    make('img', 'sak-ribbon', { src: ASSETS['deco-topright'], alt: '', draggable: 'false' }),
    make('img', 'sak-bow', { src: ASSETS['bow-blue'], alt: '', draggable: 'false' }),
    make('img', 'sak-poem', { src: ASSETS['deco-poem'], alt: '', draggable: 'false' }),
    make('img', 'sak-roses', { src: ASSETS['deco-roses'], alt: '', draggable: 'false' }),
  ]
  const signTop = make('span', 'sak-sign-top')
  signTop.textContent = 'Togawa Sakiko'
  /* The template paints the ghost signature over the ribbon (`.sign-ghost`
     follows `.deco-right`), so it is appended after it here too. */
  root.appendChild(corners[0])
  root.appendChild(corners[1])
  root.appendChild(signTop)
  root.appendChild(corners[2])
  root.appendChild(corners[3])

  /* ---- the six static accents, converted from `--sak-rail` to a fraction of
     the conversation column at runtime ---- */
  const accentNodes = []
  for (const accent of ACCENTS) {
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg')
    svg.setAttribute('class', 'sak-accent')
    svg.setAttribute('viewBox', accent.box)
    svg.setAttribute('width', String(accent.w))
    svg.setAttribute('height', String(accent.h))
    svg.setAttribute('aria-hidden', 'true')
    svg.style.color = `var(${accent.color})`
    if (accent.opacity !== undefined) svg.style.opacity = String(accent.opacity)
    for (const [d, mode] of accent.paths) {
      const path = document.createElementNS('http://www.w3.org/2000/svg', 'path')
      path.setAttribute('d', d)
      if (mode === 'stroke') {
        path.setAttribute('fill', 'none')
        path.setAttribute('stroke', 'currentColor')
        path.setAttribute('stroke-width', '2.4')
        path.setAttribute('stroke-linecap', 'round')
      } else {
        path.setAttribute('fill', 'currentColor')
      }
      svg.appendChild(path)
    }
    accentNodes.push([accent, svg])
    root.appendChild(svg)
  }

  /* ---- sidebar portrait, caption and foot fade ----
     Last in the backdrop, so it is the topmost of the decoration: the bouquet
     and the accents read as being behind her. `sideImg` is in ordinary flow and
     sizes the box; the caption is positioned wholly above that box, and the
     foot fade is a sibling so it can sit over her feet. */
  const side = make('div', 'sak-side', { 'aria-hidden': 'true' })
  const sideImg = make('img', undefined, { alt: '', draggable: 'false' })
  const caption = make('div', 'sak-caption')
  const quote = make('p', 'sak-quote')
  const signSide = make('span', 'sak-sign-side')
  signSide.textContent = 'Togawa Sakiko'
  caption.appendChild(quote)
  caption.appendChild(signSide)
  side.appendChild(sideImg)
  side.appendChild(make('div', 'sak-vignette'))
  side.appendChild(caption)
  root.appendChild(side)
  root.appendChild(make('div', 'sak-foot-fade'))

  document.body.appendChild(root)

  /* ---- portrait and poem, one pick each per load ----
     Both lists are read once here: the host hands them over in the page's index
     response, so there is nothing to swap at runtime — a reload is what picks up
     an edited `poems.json` or a new `gallery/` file. */
  const drawSources = () => {
    const portraits = ARTWORK.portraits
    sideImg.src = portraits[pickVaried(SIDE_ART_KEY, portraits.length)]
    renderVerse(quote, POEMS[pickVaried(QUOTE_KEY, POEMS.length)])
  }
  drawSources()

  /* ---- geometry ---------------------------------------------------------
     Everything in the chat area is placed against the conversation column, so
     the column's left edge and width are published as custom properties and
     republished on every sidebar change. The accents are absolutely
     positioned, so they are re-placed in step. */
  let rail = 0
  /**
   * Place one accent against the conversation column, matching the template's
   * percentages of `.flow`.
   * @param accent - the accent definition.
   * @param svg - its element.
   */
  const placeAccent = (accent, svg) => {
    const flow = window.innerWidth - rail
    svg.style.left = Math.round(rail + flow * accent.left) + 'px'
    svg.style.top = Math.round(76 + accent.top) + 'px'
  }
  /** Re-place every accent after the column has moved. */
  const placeAccents = () => {
    for (const [accent, svg] of accentNodes) placeAccent(accent, svg)
  }

  /**
   * Re-read the sidebar and republish the rail width.
   *
   * Called from the ResizeObserver, so dragging or collapsing the sidebar
   * moves the artwork with the column on the same frame rather than only on a
   * window resize.
   * @returns the sidebar element, for re-observation, or null when it is not
   * in the document yet.
   */
  const publishRail = () => {
    const sidebar = findSidebar(observed)
    if (sidebar.width <= 0) return null
    rail = sidebar.width
    const narrow = rail <= RAIL_COLLAPSED
    document.documentElement.style.setProperty('--sak-rail', rail + 'px')
    document.documentElement.style.setProperty('--sak-portrait-w', rail + 'px')
    if (narrow !== state.narrow) {
      state.narrow = narrow
      root.dataset.sakNarrow = String(narrow)
    }
    placeAccents()
    return sidebar.element
  }

  let observed = null
  /** The app frame, once `attach` has found it. */
  let appFrame = null
  /**
   * Re-take-over whichever surfaces need it.
   *
   * Called on a DOM mutation *and* on any resize: collapsing the sidebar is a
   * pure size change, so a layout box that was rejected at rail width (or a
   * column that only just grew) would otherwise never be looked at again.
   */
  const rescanSurfaces = () => {
    if (appFrame !== null && !state.disposed) tagSurfaces(appFrame, state.tagged)
  }

  const observer = new ResizeObserver(() => {
    const element = publishRail()
    if (element !== null && element !== observed) {
      if (observed !== null) observer.unobserve(observed)
      observed = element
      observer.observe(element)
    }
    rescanSurfaces()
  })
  disposers.push(() => observer.disconnect())
  disposers.push(() => {
    document.documentElement.style.removeProperty('--sak-rail')
    document.documentElement.style.removeProperty('--sak-portrait-w')
  })

  let rescanTimer = 0
  disposers.push(() => window.clearTimeout(rescanTimer))

  /**
   * Start following the running app.
   *
   * `shell.overlay` is *declared* when the layout plugin applies — which is
   * before React has rendered a single node — so the injection callback that
   * built this backdrop ran against an empty document. There was no frame to
   * find, no sidebar to measure, and no surface painted with the tokens yet;
   * that is why none of the geometry work may happen up there.
   *
   * This waits for the frame to exist, then does the measuring, the takeover
   * and the observers once.
   *
   * @param frame - the app frame, now in the document.
   */
  const attach = (frame) => {
    appFrame = frame
    observer.observe(document.documentElement)
    observed = publishRail()
    if (observed !== null) observer.observe(observed)

    tagSurfaces(frame, state.tagged)
    /* A React remount can replace a tagged surface, so the tree is watched.
       The leading edge catches a remount at once; the trailing edge re-settles
       once mutations stop, which keeps a streaming transcript from re-scanning
       on every frame. */
    const rescan = new MutationObserver(() => {
      if (state.disposed) return
      if (rescanTimer === 0) rescanSurfaces()
      window.clearTimeout(rescanTimer)
      rescanTimer = window.setTimeout(() => {
        rescanTimer = 0
        rescanSurfaces()
      }, 400)
    })
    rescan.observe(frame, { childList: true, subtree: true })
    disposers.push(() => rescan.disconnect())
  }

  let bootFrame = 0
  let waited = 0
  const boot = () => {
    if (state.disposed) return
    const frame = findFrame()
    if (frame === null) {
      /* ~10s of frames, then give up quietly: the theme degrades to its
         palette, which is still correct, only unadorned. */
      waited += 1
      if (waited > 600) {
        console.warn('[dsh-theme-sakiko] the app frame never appeared; the backdrop stays behind opaque surfaces')
        return
      }
      bootFrame = window.requestAnimationFrame(boot)
      return
    }
    attach(frame)
  }
  bootFrame = window.requestAnimationFrame(boot)
  disposers.push(() => window.cancelAnimationFrame(bootFrame))

  disposers.push(() => {
    for (const el of state.tagged) el.style.removeProperty(CLEAR_PROPERTY)
    state.tagged.clear()
  })

  /* ---- the particle field ---- */
  const particles = createParticleField(ctx, canvas)
  disposers.push(particles.dispose)

  /* ---- the preferences ---- */
  /**
   * Apply the current preferences to the backdrop.
   * @param value - the live preference object.
   */
  const applyPrefs = (value) => {
    halo.style.display = value.halo ? '' : 'none'
    canvas.style.display = value.particles ? '' : 'none'
    particles.setEnabled(value.particles)
    side.style.opacity =
      value.portrait === 'full'
        ? 'var(--sak-portrait-o-full)'
        : value.portrait === 'off'
          ? '0'
          : 'var(--sak-portrait-o)'
    side.style.display = value.portrait === 'off' ? 'none' : ''
    for (const el of corners) el.style.display = value.corners ? '' : 'none'
    signTop.style.display = value.corners ? '' : 'none'
    for (const [, svg] of accentNodes) svg.style.display = value.corners ? '' : 'none'
  }
  applyPrefs(prefs)
  prefListeners.add(applyPrefs)
  disposers.push(() => prefListeners.delete(applyPrefs))



  return () => {
    state.disposed = true
    for (const dispose of disposers) {
      try {
        dispose()
      } catch (error) {
        console.error('[dsh-theme-sakiko] teardown step failed', error)
      }
    }
    root.remove()
  }
}

/* ------------------------------------------------------------------ *
 * 7. 小祥 — the one interactive piece
 * ------------------------------------------------------------------ */

/** What 小祥 says when you click her. */
const BUBBLE_LINES = [
  '一起加油吧', '今天也要元气满满哦', '要不要听首曲子',
  '灵感来的时候，记得写下来', '我在这儿陪着你', '慢慢来，比较快',
  '写不出来也没关系', '喝口水，休息一下', '让每一个灵感都被温柔以待',
  '要好好吃饭哦', '夜深了，早点休息', '这首歌，送你',
  '别急，先把想法记下来', '你写的旋律，我都想听',
  '累了就靠一会儿吧', '陪你写下一段旋律', '我们一起慢慢完成',
  '把今天的心事，写成歌吧',
]

/** How long an automatic bubble stays before fading. */
const BUBBLE_VISIBLE_MS = 6000
/** Bubble fade duration. */
const BUBBLE_FADE_MS = 520

/**
 * 小祥, rendered into `shell.overlay`.
 *
 * She is the only part of the theme that stays in the floating layer, because
 * she is the only part that takes a click. The layer is click-through and she
 * opts back in; she stands in the frame's right margin, clear of the composer.
 */
function SakikoChibi() {
  const [value] = usePrefs()
  const jellyRef = React.useRef(null)
  const bubbleRef = React.useRef(null)
  const bubbleTimer = React.useRef(0)
  const lastLine = React.useRef(-1)

  /** Fade the bubble out. */
  const hideBubble = React.useCallback(() => {
    const bubble = bubbleRef.current
    if (bubble === null || bubble.hidden) return
    const animation = bubble.animate(
      [
        { opacity: 1, transform: 'translateY(0) scale(1)' },
        { opacity: 0, transform: 'translateY(-6px) scale(.94)' },
      ],
      { duration: BUBBLE_FADE_MS, easing: 'ease-in', fill: 'both' },
    )
    animation.onfinish = () => {
      bubble.hidden = true
      bubble.style.opacity = ''
      bubble.style.transform = ''
    }
  }, [])

  /**
   * Say one line, never repeating the previous one.
   * @param delay - ms to wait before showing.
   */
  const showBubble = React.useCallback((delay) => {
    window.clearTimeout(bubbleTimer.current)
    bubbleTimer.current = window.setTimeout(() => {
      const bubble = bubbleRef.current
      if (bubble === null) return
      let index
      do {
        index = Math.floor(Math.random() * BUBBLE_LINES.length)
      } while (BUBBLE_LINES.length > 1 && index === lastLine.current)
      lastLine.current = index
      bubble.textContent = BUBBLE_LINES[index] + ' ♪'
      bubble.hidden = false
      bubble.animate(
        [
          { opacity: 0, transform: 'translateY(8px) scale(.86)' },
          { opacity: 1, transform: 'translateY(0) scale(1)' },
        ],
        { duration: 420, easing: 'cubic-bezier(.34,1.4,.5,1)', fill: 'both' },
      )
      window.clearTimeout(bubbleTimer.current)
      bubbleTimer.current = window.setTimeout(hideBubble, BUBBLE_VISIBLE_MS)
    }, delay)
  }, [hideBubble])

  React.useEffect(() => {
    /* One line shortly after the app settles in. */
    showBubble(1400)
    return () => window.clearTimeout(bubbleTimer.current)
  }, [showBubble])

  /** Click feedback: the squash-and-stretch that gives her weight. */
  const onClick = React.useCallback(() => {
    const jelly = jellyRef.current
    if (jelly !== null) {
      jelly.classList.remove('sak-duang')
      void jelly.offsetWidth
      jelly.classList.add('sak-duang')
      window.setTimeout(() => jelly.classList.remove('sak-duang'), 820)
    }
    const bubble = bubbleRef.current
    if (bubble === null || bubble.hidden) {
      showBubble(0)
      return
    }
    /* Let the old line leave before the new one arrives — never a hard cut. */
    window.clearTimeout(bubbleTimer.current)
    const animation = bubble.animate(
      [
        { opacity: 1, transform: 'translateY(0) scale(1)' },
        { opacity: 0, transform: 'translateY(-6px) scale(.94)' },
      ],
      { duration: BUBBLE_FADE_MS, easing: 'ease-in', fill: 'both' },
    )
    animation.onfinish = () => {
      bubble.hidden = true
      bubble.style.opacity = ''
      bubble.style.transform = ''
      showBubble(90)
    }
  }, [showBubble])

  if (!value.chibi) return null

  return React.createElement('div', {
    className: 'sak-chibi',
    role: 'button',
    tabIndex: 0,
    'aria-label': '小祥',
    onClick,
    onKeyDown: (event) => {
      if (event.key === 'Enter' || event.key === ' ') {
        event.preventDefault()
        onClick()
      }
    },
  },
  React.createElement('div', {
    className: 'sak-bubble',
    ref: bubbleRef,
    hidden: true,
    'aria-live': 'polite',
  }),
  React.createElement('svg', {
    className: 'sak-chibi-heart',
    viewBox: '0 0 24 22',
    'aria-hidden': 'true',
  }, React.createElement('path', {
    fill: 'currentColor',
    d: 'M12 20.5C5 15.6 1 12 1 7.6 1 4.3 3.6 2 6.6 2c2 0 3.9 1 5.4 3 1.5-2 3.4-3 5.4-3 3 0 5.6 2.3 5.6 5.6 0 4.4-4 8-11 12.9z',
  })),
  React.createElement('div', { className: 'sak-chibi-bob' },
    React.createElement('div', { className: 'sak-chibi-jelly', ref: jellyRef },
      React.createElement('img', {
        className: 'sak-chibi-img',
        src: ARTWORK.chibi,
        alt: 'Q 版祥子抱着小黑猫',
        draggable: false,
      }))))
}

/* ------------------------------------------------------------------ *
 * 8. The hero mark
 * ------------------------------------------------------------------ */

/**
 * The blank-session brand mark: the blue bow, in place of the falling fish.
 * @param props - the slot's `{ size, className }` presentation props.
 */
function SakikoHeroMark(props) {
  const size = typeof props.size === 'number' ? props.size : 40
  return React.createElement('span', {
    className: 'sak-hero' + (props.className === undefined ? '' : ' ' + props.className),
    style: { width: size * 1.34 + 'px', height: size + 'px' },
  }, React.createElement('img', { src: ASSETS['bow-blue'], alt: '', draggable: false }))
}

/* ------------------------------------------------------------------ *
 * 9. The settings page
 * ------------------------------------------------------------------ */

/**
 * One labelled row of the theme's settings page.
 * @param props - `{ title, hint, children }`.
 */
function Row(props) {
  return React.createElement('div', { className: 'sak-set-row' },
    React.createElement('div', { className: 'sak-set-label' },
      React.createElement('b', null, props.title),
      props.hint === undefined ? null : React.createElement('span', null, props.hint)),
    props.children)
}

/**
 * A segmented choice.
 * @param props - `{ value, options, onChange }`.
 */
function Segmented(props) {
  return React.createElement('div', {
    className: 'sak-set-seg',
    role: 'group',
  }, props.options.map((option) => React.createElement('button', {
    key: option.value,
    type: 'button',
    'data-on': String(option.value === props.value),
    'aria-pressed': option.value === props.value,
    onClick: () => props.onChange(option.value),
  }, option.label)))
}

/**
 * `on` / `off` as a two-cell segmented control.
 * @param props - `{ value, onChange }`.
 */
function Toggle(props) {
  return React.createElement(Segmented, {
    value: props.value ? 'on' : 'off',
    options: [{ value: 'on', label: '开' }, { value: 'off', label: '关' }],
    onChange: (next) => props.onChange(next === 'on'),
  })
}

/**
 * The theme's own settings page.
 *
 * Preferences are browser-local (`localStorage`), not durable host settings:
 * they describe how this window is drawn, and the theme writes nothing into
 * `settings.yaml`.
 */
function SakikoSettings() {
  const [value, write] = usePrefs()

  return React.createElement('div', { className: 'sak-set' },
    React.createElement(Row, {
      title: '环境光晕',
      hint: '画面四角的柔光；关掉会让内容区更干净',
    }, React.createElement(Toggle, { value: value.halo, onChange: (v) => write({ halo: v }) })),
    React.createElement(Row, {
      title: '飘落的音符与花瓣',
      hint: '鼠标划过会带起一阵风，只有附近的元素被吹动',
    }, React.createElement(Toggle, { value: value.particles, onChange: (v) => write({ particles: v }) })),
    React.createElement(Row, {
      title: '侧栏立绘',
      hint: '立绘在会话列表之下，柔和模式让她退到背景里',
    }, React.createElement(Segmented, {
      value: value.portrait,
      options: [
        { value: 'off', label: '关闭' },
        { value: 'soft', label: '柔和' },
        { value: 'full', label: '完整' },
      ],
      onChange: (v) => write({ portrait: v }),
    })),
    React.createElement(Row, {
      title: '角落装饰',
      hint: '右上缎带、左上蝴蝶结、小诗、玫瑰与零星花叶',
    }, React.createElement(Toggle, { value: value.corners, onChange: (v) => write({ corners: v }) })),
    React.createElement(Row, {
      title: '小祥',
      hint: '右下角的 Q 版祥子；点一下会有反应',
    }, React.createElement(Toggle, { value: value.chibi, onChange: (v) => write({ chibi: v }) })),
    React.createElement('div', { className: 'sak-set-help' },
      React.createElement('h4', null, '什么时候需要重启 DSH'),
      React.createElement('p', null,
        '改 poems.json 里的诗句、往 gallery/ 丢立绘或小祥、调这里的外观开关 —— 这些都只要刷新页面。'),
      React.createElement('p', null,
        '只有改动 index.js（宿主侧代码）才需要重启：在终端停掉当前进程，重新运行 dsh web。'),
      React.createElement('p', { className: 'sak-set-help-more' },
        '细节见插件目录下的 README.md 与 gallery/README.md。')),
    React.createElement('p', { className: 'sak-set-note' },
      '所有装饰都在内容之下，不会挡住对话。配色跟随「外观」设置，浅色与深色各有一套；这里的开关只影响这台设备上的这个浏览器。'),
  )
}

/* ------------------------------------------------------------------ *
 * 10. The plugin
 * ------------------------------------------------------------------ */

/** Hard dependencies: the theme registry and the UI slot registry. */
const inject = ['theme', 'slots']

/**
 * Client plugin body.
 *
 * The stylesheet goes in at module materialization, like every shipped
 * package's, so the loader's per-record style inventory can reap it. The
 * backdrop is created inside the `shell.overlay` injection — that callback runs
 * once the shell has declared the slot, which is also the first moment the app
 * frame exists to be measured and taken over. The chibi is that slot's actual
 * occupant.
 * @param ctx - client Cordis context.
 */
function apply(ctx) {
  ctx.effect(() => ctx.theme.overrideTokens(SOURCE, TOKENS), 'theme-sakiko: token overrides')

  ctx.slots.inject('shell.overlay', () => {
    const removeBackdrop = createBackdrop(ctx)
    const offChibi = ctx.slots.register({
      name: 'shell.overlay',
      id: 'theme-sakiko',
      order: -100,
    }, SakikoChibi)
    return () => {
      offChibi()
      removeBackdrop()
    }
  })

  ctx.slots.inject('conversation.hero.brand.mark', () => ctx.slots.register({
    name: 'conversation.hero.brand.mark',
  }, SakikoHeroMark))

  ctx.slots.inject('settings.section', () => ctx.slots.register({
    name: 'settings.section',
    id: 'theme-sakiko',
    order: 40,
    label: '祥子主题',
  }, SakikoSettings))
}

installStyles()

exports.apply = apply
exports.inject = inject
