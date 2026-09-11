/**
 * dsh-theme-sakiko — browser half.
 *
 * 丰川祥子 / Togawa Sakiko (Ave Mujica) as a colour theme: moon-white light,
 * glacial silver-blue shadow. Every value is a `{ light, dark }` pair because
 * the override layer must stay legible when the user switches colour scheme.
 *
 * This is a token theme only — no artwork, no wordmark, no React. It stacks one
 * override layer over whichever base palette is active (`light`/`dark`/`system`)
 * through `ctx.theme.overrideTokens`, the documented third-party seam, so the
 * user's own Appearance preference keeps working and removing this plugin
 * restores the stock palette exactly.
 *
 * Token names are the semantic `--dsw-alias-*` / `--dsw-specific-*` set owned by
 * `@deepseek-ai/dsh-client-ui-theme`; `selftest.mjs` asserts every name here
 * exists in the installed build.
 */
window.__ModuleLoader__.load({
  id: 'dsh-theme-sakiko',
  factory: (require) => {
    var module = { exports: {} }
    var exports = module.exports
    Object.defineProperty(exports, Symbol.toStringTag, { value: 'Module' })

    /** The theme service must exist before an override layer can be stacked. */
    const inject = ['theme']

    /** One token value pair: the light-scheme and dark-scheme values. */
    const pair = (light, dark) => ({ light, dark })

    /**
     * The palette. Light mode is moonlit paper (cool white, ink-blue text);
     * dark mode is a night rehearsal room (deep glacial navy, silver text).
     * The accent is the blue of her stage lighting; a colder lavender carries
     * secondary emphasis. Semantic state colours (success / warn / error) are
     * deliberately left to the stock palette so status stays unambiguous.
     */
    const TOKENS = {
      // ── surfaces ──────────────────────────────────────────────────────────
      '--dsw-alias-bg-base': pair('rgb(247, 249, 253)', 'rgb(13, 18, 30)'),
      '--dsw-alias-bg-layer-1': pair('rgb(255, 255, 255)', 'rgb(19, 25, 39)'),
      '--dsw-alias-bg-layer-2': pair('rgb(243, 246, 252)', 'rgb(25, 33, 50)'),
      '--dsw-alias-bg-layer-3': pair('rgb(255, 255, 255)', 'rgb(32, 41, 61)'),
      '--dsw-alias-bg-overlay': pair('rgb(236, 241, 250)', 'rgb(38, 48, 70)'),
      '--dsw-alias-bg-module-platform': pair('rgb(239, 244, 252)', 'rgb(25, 33, 50)'),
      '--dsw-alias-bg-multi-select': pair('rgb(241, 246, 253)', 'rgb(28, 36, 54)'),
      '--dsw-alias-bg-skeleton': pair('rgba(96, 128, 178, 0.08)', 'rgba(168, 198, 240, 0.10)'),

      // ── feature surfaces ─────────────────────────────────────────────────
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

      // ── text ─────────────────────────────────────────────────────────────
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

      // ── brand and buttons ────────────────────────────────────────────────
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

      // ── borders ──────────────────────────────────────────────────────────
      '--dsw-alias-border-l1': pair('rgba(40, 70, 120, 0.08)', 'rgba(180, 205, 245, 0.08)'),
      '--dsw-alias-border-l2': pair('rgba(40, 70, 120, 0.14)', 'rgba(180, 205, 245, 0.14)'),
      '--dsw-alias-border-l2-darkmode-thin': pair('rgba(40, 70, 120, 0.10)', 'rgba(180, 205, 245, 0.08)'),
      '--dsw-alias-border-l3': pair('rgba(40, 70, 120, 0.18)', 'rgba(180, 205, 245, 0.18)'),
      '--dsw-alias-border-l4': pair('rgba(40, 70, 120, 0.24)', 'rgba(180, 205, 245, 0.24)'),

      // ── interaction ──────────────────────────────────────────────────────
      '--dsw-alias-interactive-bg-hover': pair('rgba(70, 120, 190, 0.07)', 'rgba(170, 205, 250, 0.09)'),
      '--dsw-alias-interactive-bg-hover-solid': pair('rgb(238, 244, 252)', 'rgb(32, 42, 62)'),
      '--dsw-alias-interactive-bg-hover-accent': pair('rgba(70, 120, 190, 0.16)', 'rgba(170, 205, 250, 0.22)'),
      '--dsw-alias-interactive-bg-active': pair('rgba(70, 120, 190, 0.12)', 'rgba(170, 205, 250, 0.15)'),

      // ── markdown and code ────────────────────────────────────────────────
      '--dsw-alias-markdown-code-block': pair('rgb(240, 245, 253)', 'rgb(17, 23, 36)'),
      '--dsw-alias-markdown-code-block-banner': pair('rgb(232, 239, 250)', 'rgb(24, 31, 47)'),
      '--dsw-alias-markdown-inline-code': pair('rgb(232, 240, 252)', 'rgb(30, 40, 60)'),
      '--dsw-alias-markdown-placeholder': pair('rgb(238, 243, 251)', 'rgb(28, 36, 54)'),
      '--dsw-alias-markdown-tag': pair('rgb(235, 241, 251)', 'rgb(32, 42, 62)'),
      '--dsw-alias-markdown-citation': pair('rgb(230, 238, 250)', 'rgb(34, 44, 64)'),
      '--dsw-alias-markdown-code-segment-selected': pair('rgb(255, 255, 255)', 'rgb(38, 50, 72)'),
      '--dsw-alias-markdown-code-segment-unselected': pair('rgb(240, 245, 253)', 'rgb(26, 34, 51)'),

      // ── business accent (the theme's blue, not a status colour) ──────────
      '--dsw-alias-state-business-primary': pair('rgb(58, 104, 178)', 'rgb(140, 182, 240)'),
      '--dsw-alias-state-business-tertiary': pair('rgb(226, 236, 250)', 'rgb(38, 50, 74)'),

      // ── scrollbars ───────────────────────────────────────────────────────
      '--dsw-alias-scrollbar-bg-l1': pair('rgb(206, 216, 234)', 'rgb(52, 64, 88)'),
      '--dsw-alias-scrollbar-bg-l2': pair('rgb(206, 216, 234)', 'rgb(66, 80, 106)'),
      '--dsw-alias-scrollbar-hover-l1': pair('rgb(178, 192, 216)', 'rgb(78, 94, 124)'),
      '--dsw-alias-scrollbar-hover-l2': pair('rgb(178, 192, 216)', 'rgb(92, 110, 144)'),

      // ── floating feedback ────────────────────────────────────────────────
      '--dsw-alias-toast-bg': pair('rgb(44, 56, 78)', 'rgb(38, 50, 72)'),
      '--dsw-alias-tooltip-bg': pair('rgb(38, 48, 68)', 'rgb(44, 56, 78)'),
    }

    /** Layer identity: one layer per source, replaced rather than stacked twice. */
    const SOURCE = 'dsh-theme-sakiko'

    /**
     * Stack the palette over the active base theme. Cordis owns the disposer,
     * so unloading the plugin (or a live reload) restores the stock tokens.
     * @param ctx - client Cordis context carrying the theme service.
     */
    function apply(ctx) {
      ctx.effect(() => ctx.theme.overrideTokens(SOURCE, TOKENS), 'theme-sakiko: token overrides')
    }

    exports.apply = apply
    exports.inject = inject
    return module.exports
  },
})
