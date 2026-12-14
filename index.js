/**
 * dsh-theme-sakiko — host (node) half.
 *
 * The package ships browser presentation only; this half exists so the Loader
 * has a row to mount, and so the two things a user can replace — the poem
 * library and the artwork — can be read from disk and handed to the browser.
 *
 * ## Why either of them comes through here
 *
 * A plugin package serves exactly one file to the browser, `client.js`; no
 * sibling file is reachable over HTTP. So this half does two things:
 *
 *   1. answers the shell's `webserver/index-inject` event — emitted fresh on
 *      **every** index render — with `global` rows carrying the current poem
 *      library and artwork listing;
 *   2. registers its own route, `/sakiko-theme`, so the browser can re-read both
 *      on demand (the settings page's refresh button) and so the gallery images
 *      are fetched rather than inlined.
 *
 * Editing `poems.json` or dropping a file in `gallery/` therefore takes effect on
 * a page reload — or immediately, via that button — with no rebuild.
 *
 * The route is the one place this package opens an HTTP surface, so it serves
 * exactly three things and nothing else, and every path is resolved and checked
 * against the directory it is allowed to come from.
 */

import { readFileSync, readdirSync, statSync } from 'node:fs'
import { extname, join, resolve, sep } from 'node:path'
import { fileURLToPath } from 'node:url'

/** Package root, and the two places edits are read from. */
const PACKAGE_DIR = fileURLToPath(new URL('.', import.meta.url))
const POEMS_FILE = join(PACKAGE_DIR, 'poems.json')
const GALLERY_DIR = join(PACKAGE_DIR, 'gallery')
const PORTRAIT_DIR = join(GALLERY_DIR, 'portraits')

/** URL prefix this half serves under. Kept in step with the client half. */
const ROUTE = '/sakiko-theme'

/** Globals the browser half reads. */
const POEMS_GLOBAL = '__SAKIKO_POEMS__'
const GALLERY_GLOBAL = '__SAKIKO_GALLERY__'

/** Longest poem accepted, in lines: taller ones would climb into the session list. */
const MAX_LINES = 4

/** What the gallery route will hand out, and how. */
const CONTENT_TYPES = {
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.avif': 'image/avif',
  '.gif': 'image/gif',
  '.svg': 'image/svg+xml',
}

/**
 * Names of the usable images in a directory.
 *
 * A missing directory is not an error — it just means the theme keeps using the
 * artwork inlined at build time.
 *
 * @param directory - the directory to list.
 * @returns sorted file names, or an empty array.
 */
function listImages(directory) {
  let names
  try {
    names = readdirSync(directory)
  } catch (error) {
    return []
  }
  return names
    .filter((name) => CONTENT_TYPES[extname(name).toLowerCase()] !== undefined)
    .sort((left, right) => left.localeCompare(right))
}

/**
 * What the browser needs to reach the gallery: the URL prefix and the file names.
 * The artwork itself stays on disk and is fetched.
 *
 * @returns the listing the client reads, or null when there is nothing to list.
 */
function readManifest() {
  const portraits = listImages(PORTRAIT_DIR)
  const chibi = listImages(GALLERY_DIR).find((name) => /^chibi\.[^.]+$/.test(name)) ?? null
  if (portraits.length === 0 && chibi === null) return null
  return { base: `${ROUTE}/gallery/`, portraits, chibi }
}

/**
 * Read and validate the poem library.
 *
 * Accepts a bare array of arrays, or `{ "poems": [...] }`. Anything malformed is
 * dropped rather than thrown, and a file that yields nothing leaves the inlined
 * copy in charge.
 *
 * @returns the valid poems, or null when the file cannot supply any.
 */
function readPoems() {
  let parsed
  try {
    parsed = JSON.parse(readFileSync(POEMS_FILE, 'utf8'))
  } catch (error) {
    console.warn('[dsh-theme-sakiko] poems.json could not be read; using the built-in set —', error.message)
    return null
  }
  return validPoems(parsed)
}

/**
 * Filter a parsed library down to the poems that can be rendered.
 * @param parsed - the parsed JSON, in either accepted shape.
 * @returns the valid poems, or null when none survive.
 */
function validPoems(parsed) {
  const listed = Array.isArray(parsed) ? parsed : parsed?.poems
  if (!Array.isArray(listed)) {
    console.warn('[dsh-theme-sakiko] poems.json is neither an array nor { "poems": [...] }; using the built-in set')
    return null
  }
  const valid = listed.filter((lines) => Array.isArray(lines)
    && lines.length >= 1 && lines.length <= MAX_LINES
    && lines.every((line) => typeof line === 'string' && line.trim() !== ''))
  if (valid.length === 0) {
    console.warn('[dsh-theme-sakiko] poems.json holds no usable poem; using the built-in set')
    return null
  }
  if (valid.length !== listed.length) {
    console.warn(`[dsh-theme-sakiko] poems.json: ${listed.length - valid.length} entry/entries ignored `
      + `(each poem must be 1-${MAX_LINES} non-empty strings)`)
  }
  return valid
}

/**
 * Resolve a request path to the one file it is allowed to name.
 *
 * Everything outside `gallery/` is refused, and a gallery path is resolved and
 * then required to still sit inside the gallery directory — so a `..` that
 * survived URL parsing (an encoded slash, decoded only here) cannot reach out of
 * it. The route serves image files and nothing else: the library and the listing
 * reach the browser through the index injection instead, which is why there is no
 * JSON endpoint to get wrong.
 *
 * @param tail - the request path with the route prefix stripped.
 * @returns the absolute file to serve, or null.
 */
function resolveTarget(tail) {
  if (tail.includes('\0')) return null
  if (!tail.startsWith('gallery/')) return null
  const target = resolve(GALLERY_DIR, tail.slice('gallery/'.length))
  if (target !== GALLERY_DIR && !target.startsWith(GALLERY_DIR + sep)) return null
  return CONTENT_TYPES[extname(target).toLowerCase()] === undefined ? null : target
}

/**
 * Serve one gallery file, a listing, or the poem library.
 *
 * Images carry a weak validator so a browser revalidates instead of re-reading a
 * multi-megabyte portrait on every load.
 *
 * @param req - the raw request.
 * @param res - the response this handler owns.
 */
function serve(req, res) {
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    res.writeHead(405, { allow: 'GET, HEAD' }).end()
    return
  }
  let pathname
  try {
    pathname = decodeURIComponent(new URL(req.url ?? '/', 'http://localhost').pathname)
  } catch (error) {
    res.writeHead(400).end()
    return
  }
  const tail = pathname.slice(ROUTE.length).replace(/^\/+/, '')
  const target = resolveTarget(tail)
  if (target === null) {
    res.writeHead(404).end()
    return
  }
  let stats
  try {
    stats = statSync(target)
  } catch (error) {
    res.writeHead(404).end()
    return
  }
  if (!stats.isFile()) {
    res.writeHead(404).end()
    return
  }
  const etag = `W/"${stats.size}-${Math.round(stats.mtimeMs)}"`
  if (req.headers['if-none-match'] === etag) {
    res.writeHead(304, { etag, 'cache-control': 'no-cache' }).end()
    return
  }
  let body
  try {
    body = readFileSync(target)
  } catch (error) {
    res.writeHead(404).end()
    return
  }
  res.writeHead(200, {
    'content-type': CONTENT_TYPES[extname(target).toLowerCase()],
    'content-length': body.length,
    etag,
    'cache-control': 'no-cache',
  })
  res.end(req.method === 'HEAD' ? undefined : body)
}

/**
 * Host plugin body.
 *
 * @param ctx - host context carrying the web server events and service.
 */
export function apply(ctx) {
  ctx.on('webserver/index-inject', (table) => {
    const poems = readPoems()
    if (poems !== null) table.push({ kind: 'global', name: POEMS_GLOBAL, value: poems })
    const gallery = readManifest()
    if (gallery !== null) table.push({ kind: 'global', name: GALLERY_GLOBAL, value: gallery })
  })

  const register = (webCtx) => {
    webCtx.effect(
      () => webCtx.webServer.register({ kind: 'prefix', path: ROUTE, handler: serve }),
      'theme-sakiko: gallery and library route',
    )
  }
  // Always register through `inject`, never by calling `register(ctx)` directly:
  // `ctx.get()` is lenient (it reports a service that is merely inactive), while
  // reading `ctx.webServer` is checked and throws unless this fiber declares the
  // inject. The direct call therefore only worked while the Web carrier was still
  // inactive — at boot in some orders, and never when the plugin is mounted into
  // an already-running Host. The inject form is correct in both cases.
  ctx.inject(['webServer'], register)
}
