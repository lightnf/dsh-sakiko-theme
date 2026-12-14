/**
 * Pre-flight check for dsh-theme-sakiko.
 *
 * The theme cannot be *seen* from here — that needs the browser — but the whole
 * architecture can be exercised, because it is all DOM and no rendering:
 *
 *   1. load `client.js` the way the module loader does
 *      (`window.__ModuleLoader__.load({ id, factory })`),
 *   2. satisfy the bundle's only external (`react`, a platform-table seed key),
 *   3. run `apply()` against a fake client context whose `theme` and `slots`
 *      services validate like the shipped ones, and a **fake DOM shaped like
 *      the real shell** — a frame holding a sidebar column, a conversation
 *      column and the `[data-shell-overlay]` layer, each painted with the
 *      published surface tokens,
 *   4. assert the architecture: the backdrop lands on `body` at `z-index: -1`,
 *      the app's base surfaces are handed over and tagged, the rail is
 *      published and follows a collapse, the chat-area art tracks the column,
 *      and teardown puts every one of those back.
 *
 *   node selftest.mjs
 */

import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { createContext, runInContext } from 'node:vm'

const PLUGIN_ID = 'dsh-theme-sakiko'
/** The list-cell / section id the plugin registers itself under. */
const SLOT_ID = 'theme-sakiko'
const PKG_ROOT = import.meta.dirname
const NPM_DSH = join(process.env.APPDATA ?? '', 'npm', 'node_modules', '@deepseek-ai', 'dsh')
/**
 * Is this shipped surface cleared by the plugin?
 *
 * An inline declaration rather than a class, because React owns the `className`
 * of these elements and rewrites it — the sidebar root swaps in its `collapsed`
 * class on every toggle, which wiped a class of ours and left the surface opaque
 * for the rest of the session.
 */
const isCleared = (el) =>
  el !== undefined && el.style.getPropertyValue('background-color') === 'transparent'

/**
 * Candidate sources of the authoritative token inventory, most authoritative
 * first.
 *
 * The first is the installed DSH, which is where the inventory lives on a normal
 * machine. A DSH source checkout also has it; point `DSH_SOURCE` at that
 * checkout's root rather than editing this file, because everyone's checkout
 * sits somewhere different — this used to name two absolute paths on the
 * author's disk, which meant nothing anywhere else and put them in a public
 * repository besides.
 */
const SOURCE_CHECKOUT = process.env.DSH_SOURCE
const TOKEN_SOURCES = [
  join(NPM_DSH, 'node_modules', '@deepseek-ai', 'dsh-client-ui-theme', 'lib', 'client.js'),
  ...(SOURCE_CHECKOUT === undefined || SOURCE_CHECKOUT === ''
    ? []
    : [join(SOURCE_CHECKOUT, 'packages', 'client', 'ui-theme', 'src', 'styles', 'design-platform.css')]),
]

/** The shell's frozen module table; a plugin may require these and nothing else. */
const PLATFORM_MODULES = [
  'react', 'react/jsx-runtime', 'react-dom', 'react-dom/client', '@deepseek-ai/cordis',
  '@deepseek-ai/dsh-client-store', '@deepseek-ai/dsh-client-ui-slots',
  '@deepseek-ai/dsh-client-ui-primitives', '@deepseek-ai/dsh-client-ui-dockkit',
]

/** The values the real design system would resolve for the light scheme. */
const BASE_FILL = 'rgb(247, 249, 253)'
const SIDE_FILL = 'rgb(238, 242, 250)'

const COLOR = /^(?:rgb|rgba|hsl|hsla)\([^)]*\)$|^#[0-9a-fA-F]{3,8}$|^[a-z]+$/i
const NUMBER = /^-?\d+(?:\.\d+)?$/

let failures = 0
const check = (label, ok, detail = '') => {
  if (ok) console.log(`  ok   ${label}`)
  else { failures++; console.log(`  FAIL ${label}${detail ? ` — ${detail}` : ''}`) }
}

// ── 0. manifest: the exact fields the client-modules scan validates ─────────
// `parseDshClient` / `clientExportOf` run inside the host's construction scan,
// so a malformed declaration here is a boot failure, not a silent skip.
const manifest = JSON.parse(readFileSync(join(PKG_ROOT, 'package.json'), 'utf8'))
const declaration = manifest.dsh?.client
check('manifest declares dsh.client', declaration !== undefined && typeof declaration === 'object')
check('dsh.client.platform is the string "web"', declaration?.platform === 'web', JSON.stringify(declaration?.platform))
check('dsh.client.immediately is a boolean', declaration?.immediately === undefined || typeof declaration.immediately === 'boolean')
check('dsh.client.external is absent or a string array',
  declaration?.external === undefined || (Array.isArray(declaration.external) && declaration.external.every(entry => typeof entry === 'string')))
const clientExport = manifest.exports?.['./client']
const clientRel = typeof clientExport === 'string' ? clientExport : clientExport?.default
check('exports["./client"] is a string or { default: string }', typeof clientRel === 'string', JSON.stringify(clientExport))
check('the ./client bundle file exists', typeof clientRel === 'string' && existsSync(join(PKG_ROOT, clientRel)), String(clientRel))
check('the host main entry exists', typeof manifest.main === 'string' && existsSync(join(PKG_ROOT, manifest.main)), String(manifest.main))

const clientSource = readFileSync(join(PKG_ROOT, 'client.js'), 'utf8')
const themeSource = readFileSync(join(PKG_ROOT, 'src', 'theme.js'), 'utf8')

/* ── the editable poem library ─────────────────────────────────────────────
   `poems.json` is the source of truth and the host half injects it fresh per
   index render, so the artifact has to carry the same set as its fallback. */
const POEM_LIMIT = 4
const poems = JSON.parse(readFileSync(join(PKG_ROOT, 'poems.json'), 'utf8'))
check('poems.json is a non-empty array', Array.isArray(poems) && poems.length > 0, String(poems.length))
check(`every poem is 1-${POEM_LIMIT} non-empty lines`,
  poems.every((lines) => Array.isArray(lines) && lines.length >= 1 && lines.length <= POEM_LIMIT
    && lines.every((line) => typeof line === 'string' && line.trim() !== '')),
  JSON.stringify(poems.map((lines) => (Array.isArray(lines) ? lines.length : lines))))
check('the build inlined exactly poems.json as the built-in fallback',
  clientSource.includes('const QUOTES = ' + JSON.stringify(poems)),
  'client.js does not carry the library verbatim')
check('the package ships poems.json', (manifest.files ?? []).includes('poems.json'))
check('the package ships the gallery folder',
  existsSync(join(PKG_ROOT, 'gallery', 'portraits')), 'gallery/portraits is missing')

/* The host half is what makes `poems.json` and `gallery/` editable without a
   rebuild, so mount it for real: call its `apply` with a context that captures
   both the injection listener and the route it registers, then drive them. This
   runs the actual file — no restart, no browser. */
const hostModule = await import(pathToFileURL(join(PKG_ROOT, 'index.js')).href)

const hostRows = []
/** Route the host half registered, if any. */
let hostRoute
const hostWebCtx = {
  effect: (callback) => callback(),
  webServer: { register: (route) => { hostRoute = route } },
}
hostModule.apply({
  on: (name, listener) => {
    if (name === 'webserver/index-inject') listener(hostRows)
  },
  get: (name) => (name === 'webServer' ? {} : undefined),
  /* The host half always registers through `inject` now (see index.js): the
     service exists only after the Web carrier is active. */
  inject: (services, callback) => {
    if (services.includes('webServer')) callback(hostWebCtx)
  },
  effect: (callback) => callback(),
})

check('the host half injects the poem library as a global row',
  hostRows.some((row) => row.kind === 'global' && row.name === '__SAKIKO_POEMS__'),
  JSON.stringify(hostRows.map((row) => `${row.kind}:${row.name}`)))
check('that row carries exactly what poems.json holds, read from disk',
  JSON.stringify(hostRows.find((row) => row.name === '__SAKIKO_POEMS__')?.value) === JSON.stringify(poems),
  JSON.stringify(hostRows.find((row) => row.name === '__SAKIKO_POEMS__')?.value))
check('the host half registers one prefix route for the gallery and the library',
  hostRoute?.kind === 'prefix' && hostRoute?.path === '/sakiko-theme' && typeof hostRoute.handler === 'function',
  JSON.stringify({ kind: hostRoute?.kind, path: hostRoute?.path }))

/** One fake response, recording what the handler wrote. */
const fakeRes = () => {
  const written = { status: 0, headers: {}, body: null }
  return {
    written,
    writeHead(status, headers) { written.status = status; written.headers = headers ?? {}; return this },
    end(body) { written.body = body ?? null; return this },
  }
}
/** Ask the route for one path. */
const askRoute = (method, url) => {
  const res = fakeRes()
  hostRoute.handler({ method, url, headers: {} }, res)
  return res.written
}

const servedPoems = askRoute('GET', '/sakiko-theme/poems.json')
check('the route serves images and nothing else',
  servedPoems.status === 404 && askRoute('GET', '/sakiko-theme/manifest.json').status === 404,
  `poems.json ${servedPoems.status}, manifest.json ${askRoute('GET', '/sakiko-theme/manifest.json').status}`)
check('the route refuses anything but GET and HEAD',
  askRoute('POST', '/sakiko-theme/gallery/x.png').status === 405,
  String(askRoute('POST', '/sakiko-theme/gallery/x.png').status))
check('the route refuses unknown paths', askRoute('GET', '/sakiko-theme/nope').status === 404)
/* Traversal. Note that `new URL()` normalises a literal `..` before the handler
   ever sees it — `/gallery/../poems.json` arrives as `/poems.json`, which is now
   refused like any other non-gallery path. What the resolve-and-check guard
   exists for is the form that survives parsing: an encoded slash, decoded *after*
   the URL parser is done with it. */
const escapes = [
  '/sakiko-theme/gallery/../../package.json',
  '/sakiko-theme/gallery/%2e%2e/%2e%2e/package.json',
  '/sakiko-theme/gallery/..%2f..%2fpackage.json',
  '/sakiko-theme/gallery/..%2fpoems.json',
]
check('the route refuses to escape the gallery directory',
  escapes.every((url) => askRoute('GET', url).status === 404),
  JSON.stringify(escapes.map((url) => `${url} -> ${askRoute('GET', url).status}`)))
check('the route refuses a non-image extension inside the gallery',
  askRoute('GET', '/sakiko-theme/gallery/secret.txt').status === 404
  && askRoute('GET', '/sakiko-theme/gallery/portraits/x.js').status === 404)

/* The build step already refuses an off-table require; re-assert it on the
   artifact actually on disk, since that is the file the host will serve. */
const requestedSpecifiers = [...clientSource.matchAll(/\brequire\(\s*(['"])([^'"]+)\1\s*\)/g)].map(m => m[2])
check('every require() in client.js is a platform-table key',
  requestedSpecifiers.every(spec => PLATFORM_MODULES.includes(spec)),
  requestedSpecifiers.filter(spec => !PLATFORM_MODULES.includes(spec)).join(', '))

// ── 1. a fake DOM shaped like the shell ────────────────────────────────────
/** Create a style object with the three APIs the plugin uses. */
function fakeStyle(el) {
  const style = {}
  style.setProperty = (name, value) => {
    style[name] = String(value)
    /* Mirror into the element so the (live) computed view sees the change, as
       it does in a browser. Without this the fake DOM hides a real trap:
       `getComputedStyle` returns a live declaration, so reading a colour a
       second time after writing it returns the value just written. */
    if (name === 'background-color') el.background = String(value)
  }
  style.getPropertyValue = (name) => (name in style ? String(style[name]) : '')
  style.removeProperty = (name) => {
    delete style[name]
    if (name === 'background-color') el.background = el.originalBackground
  }
  return style
}

/** Every element ever created, for `querySelectorAll`. */
const allElements = []

/**
 * Create a fake element.
 * @param tag - the tag name.
 * @param options - `{ rect, background }` for the geometry and paint the
 * plugin reads back.
 * @returns the element.
 */
function fakeElement(tag, options = {}) {
  let classes = new Set()
  const el = {
    tagName: String(tag).toUpperCase(),
    namespaceURI: null,
    children: [],
    parentElement: null,
    dataset: {},
    attrs: new Map(),
    isConnected: false,
    textContent: '',
    rect: { left: 0, top: 0, width: 0, height: 0, right: 0, bottom: 0, ...(options.rect ?? {}) },
    background: options.background ?? 'rgba(0, 0, 0, 0)',
    originalBackground: options.background ?? 'rgba(0, 0, 0, 0)',
    position: options.position ?? 'static',
  }
  el.style = fakeStyle(el)
  el.rect.right = el.rect.left + el.rect.width
  el.rect.bottom = el.rect.top + el.rect.height
  Object.defineProperty(el, 'className', {
    get: () => [...classes].join(' '),
    set: (value) => { classes = new Set(String(value).split(/\s+/).filter(Boolean)) },
  })
  el.classList = {
    add: (...names) => { for (const name of names) classes.add(name) },
    remove: (...names) => { for (const name of names) classes.delete(name) },
    contains: (name) => classes.has(name),
    get size() { return classes.size },
  }
  el.appendChild = (child) => {
    child.parentElement = el
    el.children.push(child)
    for (const node of walkEl(child)) node.isConnected = true
    return child
  }
  el.remove = () => {
    if (el.parentElement !== null) {
      const at = el.parentElement.children.indexOf(el)
      if (at !== -1) el.parentElement.children.splice(at, 1)
    }
    for (const node of walkEl(el)) node.isConnected = false
  }
  el.setAttribute = (name, value) => {
    el.attrs.set(name, String(value))
    if (name === 'class') el.className = String(value)
  }
  el.getAttribute = (name) => el.attrs.get(name) ?? null
  Object.defineProperty(el, 'src', {
    get: () => el.attrs.get('src') ?? '',
    set: (value) => { el.attrs.set('src', String(value)) },
  })
  el.getBoundingClientRect = () => el.rect
  el.getElementsByClassName = (name) => walkEl(el).filter((node) => node.classList.contains(name))
  el.querySelector = () => null
  el.querySelectorAll = (selector) => walkEl(el)
    .filter((node) => node !== el && matchesSelector(node, selector))
  if (String(tag).toLowerCase() === 'canvas') {
    el.getContext = () => ({
      setTransform() {}, clearRect() {}, save() {}, restore() {}, translate() {}, rotate() {},
      scale() {}, beginPath() {}, ellipse() {}, fill() {}, stroke() {}, moveTo() {}, lineTo() {},
      bezierCurveTo() {}, closePath() {}, drawImage() {}, fillRect() {},
      createLinearGradient: () => ({ addColorStop() {} }),
      fillStyle: '', strokeStyle: '', lineWidth: 0, lineCap: '', globalAlpha: 1,
    })
    el.clientWidth = options.rect?.width ?? 0
    el.clientHeight = options.rect?.height ?? 0
  }
  allElements.push(el)
  return el
}

/** Depth-first walk over an element subtree. Text nodes have no children. */
function walkEl(node, out = []) {
  out.push(node)
  for (const child of node.children ?? []) walkEl(child, out)
  return out
}

const documentElement = fakeElement('html')
const body = fakeElement('body')
documentElement.appendChild(body)

/* The app is created here but attached later: `shell.overlay` is declared when
   the layout plugin applies, which in the real client is *before* React has
   rendered a node. The plugin therefore has to tolerate an empty document at
   injection time and start following the app once it appears. */
const root = fakeElement('div', { background: 'rgba(0, 0, 0, 0)' })
const frame = fakeElement('div', { background: BASE_FILL, position: 'relative', rect: { left: 0, top: 0, width: 1600, height: 900 } })
const sidebarCol = fakeElement('div', { background: SIDE_FILL, rect: { left: 0, top: 0, width: 264, height: 900 } })
const sidebarRoot = fakeElement('div', { background: SIDE_FILL, rect: { left: 0, top: 0, width: 264, height: 900 } })
const centerCol = fakeElement('div', { background: 'rgba(0, 0, 0, 0)', rect: { left: 264, top: 0, width: 1336, height: 900 } })
const conversation = fakeElement('div', { background: BASE_FILL, position: 'relative', rect: { left: 264, top: 0, width: 1336, height: 900 } })
/* Deliberately small: a tool card paints the same token but must NOT be taken over. */
const toolCard = fakeElement('div', { background: BASE_FILL, rect: { left: 400, top: 300, width: 500, height: 200 } })
/* Deliberately a panel: full-height, same token, but positioned — must NOT be taken over. */
const rightPanel = fakeElement('div', { background: BASE_FILL, position: 'absolute', rect: { left: 1280, top: 0, width: 320, height: 900 } })
const overlayLayer = fakeElement('div', { background: 'rgba(0, 0, 0, 0)', position: 'absolute', rect: { left: 0, top: 0, width: 1600, height: 900 } })
overlayLayer.setAttribute('data-shell-overlay', 'true')

conversation.appendChild(toolCard)
conversation.appendChild(rightPanel)
sidebarCol.appendChild(sidebarRoot)
for (const child of [sidebarCol, centerCol, overlayLayer]) frame.appendChild(child)
root.appendChild(frame)

/* DSH 0.3 puts the `main` and `main.conversation` slot seats between the
   centre column and the conversation root. Both are `display: contents`
   anchors, so they add no box but push the root to DOM depth 5 — beyond the
   fixed-depth walk the surface takeover used to do. The root still carries
   its own `data-phase` hook, which is what the fix looks up. */
const mainPanel = fakeElement('div', { rect: { left: 264, top: 0, width: 1336, height: 900 } })
const mainSlot = fakeElement('div', { rect: { left: 264, top: 0, width: 1336, height: 900 } })
const conversationSlot = fakeElement('div', { rect: { left: 264, top: 0, width: 1336, height: 900 } })
mainSlot.setAttribute('data-slot', 'main')
conversationSlot.setAttribute('data-slot', 'main.conversation')
mainPanel.appendChild(mainSlot)
mainSlot.appendChild(conversationSlot)
conversationSlot.appendChild(conversation)
centerCol.appendChild(mainPanel)
conversation.setAttribute('data-phase', 'active')
/* The composer editor also carries data-phase; it paints the same token but
   is small and must not be swept up by the direct lookup. */
const composerEditor = fakeElement('div', { background: BASE_FILL, rect: { left: 500, top: 700, width: 700, height: 100 } })
composerEditor.setAttribute('data-phase', 'plain')
conversation.appendChild(composerEditor)

/** Attach the app, as React does once the shell mounts. */
function renderApp() {
  body.appendChild(root)
  /* The layout presenter writes every composed token onto `body` as an inline
     custom property, so that is where the plugin reads them back from. */
  body.style.setProperty('--dsw-alias-bg-base', BASE_FILL)
  body.style.setProperty('--dsw-specific-sidebar-fill', SIDE_FILL)
}
/** Detach it again, as a shell teardown would. */
function unmountApp() {
  root.remove()
}

/** `<style>` tags the bundle appended to the fake head. */
const styleTags = []
const head = fakeElement('head')
head.appendChild = (child) => {
  styleTags.push(child)
  child.parentElement = head
  return child
}

/** The one selector the plugin's style installer guards on. */
const matchesSelector = (el, selector) => {
  /* Text nodes are not elements and match nothing. */
  if (el.nodeType === 3 || el.attrs === undefined) return false
  const cssMatch = /^style\[data-plugin-css="(.*)"\]$/.exec(selector)
  if (cssMatch !== null) return el.tagName === 'STYLE' && el.dataset.pluginCss === cssMatch[1]
  const attrMatch = /^\[([a-z-]+)\]$/.exec(selector)
  if (attrMatch !== null) return el.attrs.has(attrMatch[1])
  const classMatch = /^\.([A-Za-z0-9_-]+)$/.exec(selector)
  if (classMatch !== null) return el.classList.contains(classMatch[1])
  const tags = selector.split(',').map((part) => part.trim().toUpperCase())
  return tags.includes(el.tagName)
}

const document = {
  documentElement,
  body,
  head,
  hidden: false,
  querySelector(selector) {
    for (const el of walkEl(documentElement)) {
      if (el === documentElement || el === body) continue
      if (matchesSelector(el, selector)) return el
    }
    for (const el of styleTags) if (matchesSelector(el, selector)) return el
    return null
  },
  querySelectorAll(selector) {
    const found = []
    for (const el of walkEl(documentElement)) {
      if (el === documentElement || el === body) continue
      if (matchesSelector(el, selector)) found.push(el)
    }
    return found
  },
  createElement: (tag) => fakeElement(tag),
  createElementNS: (ns, tag) => {
    const el = fakeElement(tag)
    el.namespaceURI = ns
    return el
  },
  createTextNode: (text) => ({ nodeType: 3, textContent: text, parentElement: null, children: [], isConnected: false }),
  addEventListener() {},
  removeEventListener() {},
}

/** ResizeObserver that the test can fire by hand. */
const resizeObservers = []
class FakeResizeObserver {
  constructor(callback) { this.callback = callback; this.targets = []; resizeObservers.push(this) }
  observe(target) { this.targets.push(target) }
  unobserve(target) { this.targets = this.targets.filter((t) => t !== target) }
  disconnect() { this.targets = [] }
  fire() { this.callback([], this) }
}

/** MutationObserver that the test can fire by hand. */
const mutationObservers = []
class FakeMutationObserver {
  constructor(callback) { this.callback = callback; mutationObservers.push(this) }
  observe() {}
  disconnect() { this.disconnected = true }
  fire() { if (this.disconnected !== true) this.callback([]) }
}

const timers = new Map()
let nextTimer = 0

/** Queued `requestAnimationFrame` callbacks, so the test drives frames. */
const frameQueue = []
/** Run the pending animation frames, up to `rounds` generations. */
function flushFrames(rounds = 4) {
  for (let i = 0; i < rounds; i += 1) {
    const pending = frameQueue.splice(0, frameQueue.length)
    if (pending.length === 0) return
    for (const callback of pending) callback(0)
  }
}

/** Minimal structural React: builds a `props.children` tree and runs effects. */
const React = {
  createElement: (type, props, ...children) => {
    const kids = children.flat().filter((child) => child !== null && child !== undefined && child !== false)
    return {
      type,
      key: props?.key ?? null,
      props: {
        ...(props ?? {}),
        children: kids.length === 0 ? undefined : kids.length === 1 ? kids[0] : kids,
      },
    }
  },
  useState: (initial) => [typeof initial === 'function' ? initial() : initial, () => {}],
  useEffect: (effect) => { effect() },
  useCallback: (fn) => fn,
  useRef: (initial) => ({ current: initial }),
  Fragment: Symbol('Fragment'),
}

const storage = new Map()
const mediaListeners = []
/* A distinctive library, so the rendered poem proves the *injected* set was used
   rather than the copy inlined at build time. Two entries so the picker really
   has to choose, and the memory is pre-seeded below so the no-repeat rule is
   exercised rather than assumed. */
const INJECTED_POEMS = [['注入的第一首'], ['注入的第二首']]
/** Storage key remembering the last poem. */
const QUOTE_KEY = 'dsh-theme-sakiko/quote'
const window = {
  __ModuleLoader__: { load: (definition) => { captured = definition } },
  __SAKIKO_POEMS__: INJECTED_POEMS,
  localStorage: {
    getItem: (key) => storage.get(key) ?? null,
    setItem: (key, value) => storage.set(key, String(value)),
  },
  matchMedia: () => ({ matches: false, addEventListener: (_, fn) => mediaListeners.push(fn), removeEventListener() {} }),
  innerWidth: 1600,
  innerHeight: 900,
  devicePixelRatio: 1,
  addEventListener() {},
  removeEventListener() {},
  setTimeout: (fn, delay) => { nextTimer += 1; timers.set(nextTimer, { fn, delay }); return nextTimer },
  clearTimeout: (id) => timers.delete(id),
  requestAnimationFrame: (fn) => { frameQueue.push(fn); return frameQueue.length },
  cancelAnimationFrame() {},
  Image: class { set src(_value) {} },
}

/**
 * The fake design system: same lookups the real one answers, and — like the
 * real one — a **live** view, so a stale read is reproduced rather than hidden.
 */
const getComputedStyle = (el) => ({
  get backgroundColor() { return el.background ?? 'rgba(0, 0, 0, 0)' },
  get position() { return el.position ?? 'static' },
  getPropertyValue: (name) => (el.style?.getPropertyValue ? el.style.getPropertyValue(name) : ''),
})

const sandbox = {
  window,
  document,
  React,
  console,
  performance: { now: () => 0 },
  getComputedStyle,
  ResizeObserver: FakeResizeObserver,
  MutationObserver: FakeMutationObserver,
  Path2D: class { constructor() {} },
  /* `new Image()` is a browser global; the plugin uses it for the sprite. */
  Image: window.Image,
  Date,
  JSON,
  Math,
  Object,
  Array,
  String,
  Number,
  Error,
  TypeError,
  Symbol,
  Set,
  Map,
  Promise,
  parseFloat,
  parseInt,
  isNaN,
}

// ── 2. load the browser half the way the module loader does ────────────────
let captured
const context = createContext(sandbox)
runInContext(clientSource, context, { filename: 'client.js' })

check('bundle registers one module with the loader', captured !== undefined && typeof captured.factory === 'function')
check('bundle id is the package name', captured?.id === manifest.name,
  `bundle ${JSON.stringify(captured?.id)} vs package ${JSON.stringify(manifest.name)}`)

const required = []
const moduleExports = captured.factory((specifier) => {
  required.push(specifier)
  if (specifier === 'react') return React
  throw new Error(`unexpected external request: ${specifier}`)
})
check('bundle requires only react', required.length === 1 && required[0] === 'react', required.join(', '))
check('the stylesheet was appended once, tagged for the loader inventory',
  styleTags.length === 1 && styleTags[0]?.dataset.plugin === PLUGIN_ID
  && styleTags[0]?.dataset.pluginCss === `${PLUGIN_ID}/theme.css`,
  JSON.stringify(styleTags.map((tag) => tag.dataset)))
const css = styleTags[0]?.textContent ?? ''
check('the stylesheet is non-trivial', css.length > 2000, String(css.length))
check('exports a cordis plugin body', typeof moduleExports.apply === 'function')
check('injects the theme and slots services',
  Array.isArray(moduleExports.inject) && moduleExports.inject.includes('theme') && moduleExports.inject.includes('slots'),
  JSON.stringify(moduleExports.inject))

// ── 3. run apply() against services that validate like the real ones ───────
const registrations = []
const injections = []
const subscriptions = []
const layers = new Map()
const slotDisposers = []

const ctx = {
  effect(callback) {
    const returned = callback()
    return typeof returned === 'function' ? returned : () => {}
  },
  on(name) {
    subscriptions.push(name)
    return () => {}
  },
  theme: {
    /* Mirrors ThemeRuntime.overrideTokens' runtime validation, including the
       teaching error a bare string produces. */
    overrideTokens(source, tokens) {
      if (typeof source !== 'string' || source.length === 0) throw new TypeError('source must be a non-empty string')
      for (const [name, value] of Object.entries(tokens)) {
        if (typeof value === 'string') {
          throw new TypeError(`theme override "${name}" from "${source}" is a bare string — pass { light, dark }`)
        }
        if (typeof value !== 'object' || value === null
          || typeof value.light !== 'string' || typeof value.dark !== 'string') {
          throw new TypeError(`theme override "${name}" from "${source}" must map to a { light, dark } pair of strings`)
        }
      }
      layers.set(source, tokens)
      return () => layers.delete(source)
    },
    /* Mirrors the composed snapshot the components read. */
    getTheme() {
      const tokens = {}
      for (const [name, modes] of layers.get(PLUGIN_ID) ?? []) tokens[name] = modes.light
      return { active: { colorScheme: 'light', tokens } }
    },
  },
  slots: {
    inject(key, callback) {
      injections.push(key)
      const effect = callback()
      slotDisposers.push(typeof effect === 'function' ? effect : () => {})
      return () => {}
    },
    register(options, component) {
      registrations.push({ options, component })
      return () => {
        const at = registrations.findIndex((entry) => entry.options === options)
        if (at !== -1) registrations.splice(at, 1)
      }
    },
  },
}

try {
  /* Pretend the previous load showed the first poem, so the theme has to pick
     the other one. */
  storage.set(QUOTE_KEY, '0')
  moduleExports.apply(ctx)
  check('apply() registers without throwing', true)
} catch (error) {
  check('apply() registers without throwing', false, `${error.message}\n${error.stack}`)
}
/* The shell has not rendered yet at this point — exactly as in the browser. */
flushFrames()

const layer = layers.get(PLUGIN_ID)
check('registers exactly one override layer, owned by this package', layer !== undefined)

const bySlot = (name) => registrations.filter((entry) => entry.options.name === name)
const overlay = bySlot('shell.overlay')
check('occupies shell.overlay exactly once', overlay.length === 1, String(overlay.length))
check('the overlay entry uses its own list cell and orders below the shipped entries',
  overlay[0]?.options.id === SLOT_ID && typeof overlay[0]?.options.order === 'number' && overlay[0].options.order < 0,
  JSON.stringify(overlay[0]?.options))
check('registers the blank-session hero mark', bySlot('conversation.hero.brand.mark').length === 1)
const section = bySlot('settings.section')
check('registers one settings page with a nav label',
  section.length === 1 && section[0]?.options.id === SLOT_ID && typeof section[0].options.label === 'string',
  JSON.stringify(section[0]?.options))
check('the three registrations waited on their slots',
  ['shell.overlay', 'conversation.hero.brand.mark', 'settings.section'].every((key) => injections.includes(key)),
  injections.join(', '))

// ── 4. the backdrop: the app's real bottom layer ───────────────────────────
const backdrop = body.children.find((child) => child.classList.contains('sak-backdrop'))
check('the backdrop is a direct child of <body>', backdrop !== undefined,
  body.children.map((c) => c.className).join(', '))
if (backdrop !== undefined) {
  check('it is marked so the frame can be found from it', backdrop.attrs.get('data-sakiko') === 'backdrop')
  check('it is hidden from assistive tech', backdrop.attrs.get('aria-hidden') === 'true')
  const classes = walkEl(backdrop).map((el) => el.className).flatMap((name) => String(name).split(' '))
  check('it paints the two tints, the halo and the particle canvas',
    ['sak-tint-base', 'sak-tint-side', 'sak-halo', 'sak-particles'].every((name) => classes.includes(name)),
    [...new Set(classes)].filter(Boolean).join(' '))
  check('it carries the whole corner set and the portrait block',
    ['sak-ribbon', 'sak-bow', 'sak-poem', 'sak-roses', 'sak-side', 'sak-quote', 'sak-sign-side']
      .every((name) => classes.includes(name)),
    [...new Set(classes)].filter(Boolean).join(' '))
  check('the six static accents from the template are present',
    classes.filter((name) => name === 'sak-accent').length === 6,
    String(classes.filter((name) => name === 'sak-accent').length))
  check('every image is an inlined data URI (the host serves no other file)',
    walkEl(backdrop).filter((el) => el.tagName === 'IMG')
      .every((el) => String(el.attrs.get('src') ?? '').startsWith('data:image/webp;base64,')),
    walkEl(backdrop).filter((el) => el.tagName === 'IMG').map((el) => String(el.attrs.get('src')).slice(0, 24)).join(' | '))
  check('the chibi is NOT in the backdrop — she is the interactive overlay piece',
    classes.includes('sak-chibi') === false)

  /* Paint order inside the backdrop. The bouquet has to read as being *behind*
     her, so she is the last decoration appended, and the foot fade — the band
     that keeps the settings row legible once she reaches the page bottom — has
     to be over her feet, so it comes after her. */
  const flat = walkEl(backdrop)
  const at = (name) => flat.findIndex((el) => el.classList !== undefined && el.classList.contains(name))
  check('the portrait paints over the rose cluster',
    at('sak-roses') !== -1 && at('sak-side') !== -1 && at('sak-roses') < at('sak-side'),
    `roses@${at('sak-roses')} side@${at('sak-side')}`)
  check('the portrait is the last thing above the tints and the particles',
    ['sak-tint-base', 'sak-tint-side', 'sak-halo', 'sak-particles', 'sak-bow', 'sak-poem', 'sak-accent']
      .every((name) => at(name) < at('sak-side')),
    `side@${at('sak-side')}`)
  check('the foot fade paints over her feet', at('sak-foot-fade') > at('sak-side'),
    `side@${at('sak-side')} fade@${at('sak-foot-fade')}`)

  /* The caption is a block of its own, wholly above the portrait's box, so the
     image and the head fade inside that box cannot reach it. */
  const caption = flat.find((el) => el.classList !== undefined && el.classList.contains('sak-caption'))
  check('the caption holds the quote and the signature as its children',
    caption !== undefined
    && caption.children.some((el) => el.classList.contains('sak-quote'))
    && caption.children.some((el) => el.classList.contains('sak-sign-side')),
    caption === undefined ? 'no caption' : String(caption.children.length))
  check('the caption sits outside and above the portrait box',
    /\.sak-caption\{[^}]*bottom:calc\(100% \+ 4px\)/.test(css.replace(/\s+/g, ' ')))
  check('neither caption line is positioned inside the portrait box any more',
    /\.sak-quote\{[^}]*position:absolute/.test(css.replace(/\s+/g, ' ')) === false
    && /\.sak-sign-side\{[^}]*position:absolute/.test(css.replace(/\s+/g, ' ')) === false)
  check('the portrait reaches the page bottom',
    /\.sak-side\{[^}]*bottom:0/.test(css.replace(/\s+/g, ' ')),
    'the portrait is still inset from the bottom')

  /* ── the poem ────────────────────────────────────────────────────────────
     One poem per load, chosen from the injected library, rendered as lines
     joined by <br> inside the same element. */
  const quoteEl = flat.find((el) => el.classList !== undefined && el.classList.contains('sak-quote'))
  /** Rebuild the poem's lines from its text nodes and <br> elements. */
  const quoteLines = () => {
    if (quoteEl === undefined) return null
    const lines = ['']
    for (const child of quoteEl.children) {
      if (child.tagName === 'BR') lines.push('')
      else lines[lines.length - 1] += child.textContent ?? ''
    }
    return lines
  }
  check('the poem comes from the injected library, not the built-in copy',
    INJECTED_POEMS.some((poem) => JSON.stringify(poem) === JSON.stringify(quoteLines())),
    JSON.stringify(quoteLines()))
  check('the poem is one poem, rendered as text nodes joined by <br>',
    quoteEl !== undefined && quoteEl.children.every((child) => child.tagName === 'BR' || child.nodeType === 3),
    quoteEl === undefined ? 'no quote' : String(quoteEl.children.length))
  check('a reload never shows the same poem twice in a row',
    JSON.stringify(quoteLines()) === JSON.stringify(INJECTED_POEMS[1]),
    `rendered ${JSON.stringify(quoteLines())}, previous was ${JSON.stringify(INJECTED_POEMS[0])}`)
  check('and it remembers this load for the next one',
    storage.get(QUOTE_KEY) === '1',
    JSON.stringify(storage.get(QUOTE_KEY)))
  /* The settings page has to state the rule rather than offer a control that can
   only fail: an earlier refresh button promised "点这里立即生效" while the route it
   called did not exist until DSH was restarted. */
check('the settings page states which edits need a DSH restart',
  themeSource.includes('什么时候需要重启 DSH')
  && themeSource.includes('只有改动 index.js')
  && themeSource.includes('dsh web')
  && /\.sak-set-help\{/.test(css.replace(/\s+/g, ' ')),
  'the settings page no longer explains the restart rule')
check('there is no refresh control left to promise a live reload',
  themeSource.includes('refreshSources') === false
  && themeSource.includes('sak-set-act') === false
  && themeSource.includes('立即生效，不用刷新') === false,
  'a live-refresh affordance survived')
check('the host route has no JSON endpoint to get wrong',
  readFileSync(join(PKG_ROOT, 'index.js'), 'utf8').includes('sendJson') === false,
  'index.js still declares a JSON responder')
check('the portrait picker uses the same remember-and-vary helper',
    storage.get('dsh-theme-sakiko/side-art') !== undefined,
    JSON.stringify(storage.get('dsh-theme-sakiko/side-art')))
}
check('the backdrop is the bottom layer', /\.sak-backdrop\{[^}]*z-index:\s*-1/.test(css.replace(/\s+/g, ' ')),
  'no z-index:-1 on .sak-backdrop')
check('the backdrop cannot take a click', /\.sak-backdrop\{[^}]*pointer-events:\s*none/.test(css.replace(/\s+/g, ' ')))

/* The regression this test exists for: at injection time the document is
   empty, so nothing may be measured and nothing may be tagged. Doing that work
   up front is what left the theme unadorned behind opaque surfaces. */
check('nothing is measured or taken over before the app has rendered',
  documentElement.style.getPropertyValue('--sak-rail') === ''
  && [frame, sidebarCol, conversation].every((el) => isCleared(el) === false),
  `rail=${JSON.stringify(documentElement.style.getPropertyValue('--sak-rail'))}`)

/* Now React renders the shell. */
renderApp()
flushFrames()

// ── 5. the app's base surfaces are handed over ─────────────────────────────
check('the plugin started following the app once it appeared',
  documentElement.style.getPropertyValue('--sak-rail') !== '' && isCleared(frame),
  `rail=${JSON.stringify(documentElement.style.getPropertyValue('--sak-rail'))}`)
check('the app frame is taken over', isCleared(frame))
check('the sidebar column is taken over', isCleared(sidebarCol))
check('the conversation column is taken over', isCleared(conversation))
check('the deep conversation root behind the slot seats is taken over by its data-phase hook',
  isCleared(conversation) && conversation.getAttribute('data-phase') === 'active')
check('the small data-phase composer editor is NOT taken over', isCleared(composerEditor) === false)
check('a tool card painting the same token is NOT taken over', isCleared(toolCard) === false)
check('a full-height positioned panel is NOT taken over', isCleared(rightPanel) === false)
check('a transparent layout box is NOT taken over', isCleared(centerCol) === false)
check('the overlay layer itself is NOT taken over', isCleared(overlayLayer) === false)
check('the clear goes in as an inline !important declaration, not a class',
  themeSource.includes('takeOver(el)')
  && themeSource.includes("setProperty(CLEAR_PROPERTY, CLEAR_VALUE, 'important')")
  && themeSource.includes('sak-clear') === false
  && css.includes('sak-clear') === false,
  'the clear still depends on a class React will rewrite')

/* The bow sits at the column's left edge and the header insets its content by
   only 20px, so the session title starts under the ribbon. One rule keys off the
   shell's own `data-phase` hook to give it room. */
check('the session header is inset so the title clears the bow',
  /\[data-phase\] header\{[^}]*padding-left:80px/.test(css.replace(/\s+/g, ' ')),
  'no header inset rule')
check('the composer seat keeps no backdrop of its own',
  /\[data-composer-seat\]\{[^}]*background-image:none/.test(css.replace(/\s+/g, ' ')),
  'the composer seat still paints an opaque band over the roses')
check('the session list keeps no bottom scroll fade over the backdrop',
  /\[data-slot="sidebar\.workspaces"\] \[class\$="_fade"\]\{[^}]*display:none/.test(css.replace(/\s+/g, ' ')),
  'the workspace fade is still painted')
check('the shipped-selector set is exactly the three documented rules',
  [...css.matchAll(/^([^\s@][^{\n]*)\{/gm)]
    .map((m) => m[1].trim())
    .filter((selector) => selector.split(',').some((part) => part.trim().startsWith('.sak-') === false))
    .every((selector) => selector === '[data-phase] header'
      || selector === '[data-slot="sidebar.workspaces"] [class$="_fade"]'
      || selector === '[data-composer-seat]'),
  'an unexpected shipped selector is present')
check('the title has room past the bow, measured rather than guessed',
  /* bow: left 8px + width 58px; header inset 80px. */
  Number(/\[data-phase\] header\{[^}]*padding-left:(\d+)px/.exec(css.replace(/\s+/g, ' '))?.[1]) > 8 + 58,
  'the inset does not clear the bow')

// ── 6. geometry follows the sidebar ────────────────────────────────────────
check('the rail width is published on <html>', documentElement.style.getPropertyValue('--sak-rail') === '264px',
  documentElement.style.getPropertyValue('--sak-rail'))
check('the chat area is placed against the rail, not the frame',
  css.includes('--sak-x: var(--sak-rail') && css.includes('--sak-w: calc(100% - var(--sak-rail'),
  'no derived column variables')
check('the roses anchor to the conversation column so a collapse keeps the composition',
  /\.sak-roses\{[^}]*left:\s*calc\(var\(--sak-x\)\s*-\s*52px\)/.test(css.replace(/\s+/g, ' ')),
  'roses are not anchored to --sak-x - 52px')
check('the template geometry is carried over verbatim',
  ['left:calc(var(--sak-x) + 8px); top:6px', 'width:58px'].every((piece) => css.includes(piece))
  && css.includes('right:26px; top:6px') && css.includes('width:230px')
  && css.includes('top:calc(var(--sak-head) + 150px)') && css.includes('width:340px')
  && css.includes('bottom:-46px') && css.includes('width:350px')
  && /\.sak-chibi\{[^}]*right:2px[^}]*bottom:-8px[^}]*width:150px/.test(css.replace(/\s+/g, ' ')))

/* This is the regression the inline clear exists for. React owns the className
   of these elements and rewrites it whenever it re-renders them — the sidebar
   root swaps in its `collapsed` class on every toggle. A class-based clear was
   silently wiped here, and because the element stayed in the plugin's "already
   taken over" set it was never re-applied: the sidebar went opaque again and
   covered the portrait for the rest of the session. */
sidebarRoot.className = 'sidebarRoot collapsed'
check('the clear survives React rewriting className on a taken-over surface',
  isCleared(sidebarRoot))

/* Collapse the sidebar and let the observer fire. */
sidebarCol.rect = { left: 0, top: 0, width: 56, height: 900, right: 56, bottom: 900 }
sidebarRoot.rect = { left: 0, top: 0, width: 56, height: 900, right: 56, bottom: 900 }
for (const observer of resizeObservers) observer.fire()
check('collapsing the sidebar republishes the rail', documentElement.style.getPropertyValue('--sak-rail') === '56px',
  documentElement.style.getPropertyValue('--sak-rail'))
check('a collapsed sidebar slides the portrait away without changing its box',
  /\.sak-backdrop\[data-sak-narrow="true"\] \.sak-side\{[^}]*transform:translateX\(-105%\)/.test(css.replace(/\s+/g, ' '))
  && /data-sak-narrow[^{]*\{[^}]*display/.test(css.replace(/\s+/g, ' ')) === false
  && /data-sak-narrow[^{]*\{[^}]*width:0/.test(css.replace(/\s+/g, ' ')) === false,
  'the rail rule must not resize or hide the portrait')
check('the backdrop does not use paint containment (it caused a stale composite)',
  /\.sak-backdrop\{[^}]*contain:/.test(css.replace(/\s+/g, ' ')) === false, 'contain is still present')
check('the rail itself stays taken over while collapsed',
  isCleared(sidebarCol))

/* Expand it again — the decoration must come back. This is the regression the
   size-change rescan exists for: a collapse is a pure resize, so a surface that
   was rejected (or replaced) at rail width has no mutation to be caught by. */
sidebarCol.rect = { left: 0, top: 0, width: 360, height: 900, right: 360, bottom: 900 }
sidebarRoot.rect = { left: 0, top: 0, width: 360, height: 900, right: 360, bottom: 900 }
for (const observer of resizeObservers) observer.fire()
check('expanding the sidebar republishes the rail and restores the portrait',
  documentElement.style.getPropertyValue('--sak-rail') === '360px' && backdrop?.dataset.sakNarrow === 'false',
  `${documentElement.style.getPropertyValue('--sak-rail')} / ${backdrop?.dataset.sakNarrow}`)

/* A surface that replaces the old one while collapsed must be picked up when it
   grows, without any mutation to trigger a scan. */
const swappedSidebar = fakeElement('div', { background: SIDE_FILL, rect: { left: 0, top: 0, width: 360, height: 900 } })
sidebarCol.appendChild(swappedSidebar)
for (const observer of resizeObservers) observer.fire()
check('a surface that only appears through a resize is still taken over',
  isCleared(swappedSidebar))

/* A remount: a fresh conversation surface must be taken over too. */
const remounted = fakeElement('div', { background: BASE_FILL, rect: { left: 360, top: 0, width: 1240, height: 900 } })
centerCol.appendChild(remounted)
for (const observer of mutationObservers) observer.fire()
check('a remounted base surface is taken over on the leading edge', isCleared(remounted))

/* A collapse must not hide the chat-area poem: it belongs to the other column. */
check('the rail rule only moves the sidebar portrait',
  (css.replace(/\s+/g, ' ').match(/data-sak-narrow/g) ?? []).length === 1,
  'data-sak-narrow is used by more than the portrait rule')
check('a narrow window still hides both, as the last resort',
  /@media \(max-width: 880px\)[\s\S]{0,120}display:none/.test(css))

// ── 7. 小祥 stays in the overlay and stays clickable ───────────────────────
const chibiTree = overlay[0]?.component({})
const walkTree = (node) => {
  const classes = []
  const visit = (current) => {
    if (current === null || current === undefined || typeof current !== 'object') return
    if (Array.isArray(current)) { current.forEach(visit); return }
    if (current.type === undefined) return
    if (typeof current.type === 'function') { visit(current.type(current.props)); return }
    if (typeof current.props.className === 'string') classes.push(...current.props.className.split(/\s+/))
    visit(current.props.children)
  }
  visit(node)
  return classes
}
const chibiClasses = walkTree(chibiTree)
check('the overlay entry renders the chibi', chibiClasses.includes('sak-chibi'), chibiClasses.join(' '))
check('the chibi opts back into pointer events', /\.sak-chibi\{[^}]*pointer-events:\s*auto/.test(css.replace(/\s+/g, ' ')))
check('the chibi is keyboard reachable', chibiTree.props?.role === 'button' && chibiTree.props?.tabIndex === 0)
const chibiCss = css.replace(/\s+/g, ' ')
check('the chibi rests without animation; idle motion only runs on hover/focus',
  ['.sak-chibi-bob{', '.sak-chibi-img{', '.sak-chibi-heart{'].every((selector) => {
    const at = chibiCss.indexOf(selector)
    return at !== -1 && !chibiCss.slice(at, chibiCss.indexOf('}', at)).includes('animation:')
  })
  && /\.sak-chibi:hover \.sak-chibi-bob, \.sak-chibi:focus-visible \.sak-chibi-bob\{[^}]*animation:sak-bob/.test(chibiCss),
  'an idle chibi animation still runs at rest')
check('the chibi drop-shadow filter is gone', chibiCss.includes('filter:drop-shadow(0 6px 12px') === false)

// ── 8. validate the palette ────────────────────────────────────────────────
const tokenSource = TOKEN_SOURCES.find((candidate) => existsSync(candidate))
check('found an authoritative token inventory', tokenSource !== undefined, TOKEN_SOURCES.join(' | '))

const entries = Object.entries(layer ?? {})
const designTokens = entries.filter(([name]) => name.startsWith('--dsw-'))
const ownTokens = entries.filter(([name]) => name.startsWith('--sak-'))
const strayTokens = entries.filter(([name]) => !name.startsWith('--dsw-') && !name.startsWith('--sak-'))
check('every overridden name is either a --dsw-* design token or a --sak-* theme axis',
  strayTokens.length === 0, strayTokens.map(([name]) => name).join(', '))

if (tokenSource !== undefined) {
  const raw = readFileSync(tokenSource, 'utf8')
  const names = new Set([...raw.matchAll(/(--dsw-alias-[a-z0-9-]+|--dsw-specific-[a-z0-9-]+)\s*:/g)].map((m) => m[1]))
  const unknown = designTokens.filter(([name]) => !names.has(name)).map(([name]) => name)
  check(`all ${designTokens.length} --dsw-* overrides exist in the installed theme`, unknown.length === 0, unknown.join(', '))
  console.log(`       inventory: ${names.size} tokens from ${tokenSource.includes('node_modules') ? 'installed dsh-client-ui-theme' : tokenSource}`)
}

const badColors = designTokens.filter(([, value]) => !COLOR.test(value.light) || !COLOR.test(value.dark))
check('every --dsw-* value is a valid CSS colour in both modes', badColors.length === 0,
  badColors.map(([name]) => name).join(', '))

const NUMBER_AXES = /^--sak-(?:portrait-o|portrait-o-full|particle-o|halo-o)/
const badNumbers = ownTokens.filter(([name]) => NUMBER_AXES.test(name)
  && (!NUMBER.test(entries.find(([n]) => n === name)[1].light) || !NUMBER.test(entries.find(([n]) => n === name)[1].dark)))
check('every numeric --sak-* axis parses as a number in both modes', badNumbers.length === 0,
  badNumbers.map(([name]) => name).join(', '))
const schemeVarying = entries.filter(([, value]) => value.light !== value.dark)
check('the palette actually differs between light and dark', schemeVarying.length >= entries.length - 3,
  `${schemeVarying.length}/${entries.length} vary`)

// ── 9. the settings page renders, and the stylesheet covers what it uses ────
const settingsClasses = walkTree(section[0]?.component({ close: () => {} }))
check('the settings page renders its rows',
  settingsClasses.filter((name) => name === 'sak-set-row').length >= 5,
  String(settingsClasses.filter((name) => name === 'sak-set-row').length))
const heroClasses = walkTree(bySlot('conversation.hero.brand.mark')[0]?.component({ size: 44 }))
const usedClasses = [...new Set([...chibiClasses, ...settingsClasses, ...heroClasses])].filter(Boolean)
const missing = usedClasses.filter((name) => !css.includes(`.${name}`))
check(`all ${usedClasses.length} classes the components use are styled`, missing.length === 0, missing.join(', '))

check('the stylesheet touches no shipped selector',
  [...css.matchAll(/^([^\s@][^{]*)\{/gm)]
    .map((m) => m[1].trim())
    .every((selector) => selector.split(',').every((part) => part.trim().startsWith('.sak-') || part.trim() === 'from' || part.trim() === 'to')),
  'a non-.sak- selector is present')
check('reduced motion is honoured', css.includes('prefers-reduced-motion') && themeSource.includes('prefers-reduced-motion'))
check('the particle loop is preference-gated, at 30fps and 1x backing DPR',
  themeSource.includes('particles.setEnabled(value.particles)')
  && /const CANVAS_DPR = 1\b/.test(themeSource)
  && /const PARTICLE_FPS = 30\b/.test(themeSource),
  'the particle loop can still run when hidden or draw at full rate')

// ── 10. teardown puts everything back ──────────────────────────────────────
for (const dispose of slotDisposers) dispose()
check('teardown removes the backdrop from <body>',
  body.children.some((child) => child.classList.contains('sak-backdrop')) === false)
check('teardown clears every taken-over surface',
  [frame, sidebarCol, conversation, remounted].every((el) => isCleared(el) === false))
check('teardown removes the published rail',
  documentElement.style.getPropertyValue('--sak-rail') === '')
check('teardown disconnects the observers',
  resizeObservers.every((observer) => observer.targets.length === 0)
  && mutationObservers.every((observer) => observer.disconnected === true))

console.log(`\n${failures === 0 ? 'PASS' : `FAIL (${failures})`}`)
process.exit(failures === 0 ? 0 : 1)
