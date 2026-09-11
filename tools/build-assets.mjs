/**
 * build-assets.mjs — turn the sakiko-chat artwork into a single JS asset table.
 *
 * The DSH client-module loader serves exactly one browser artifact per package
 * (`exports["./client"]`); a plugin bundle is one flat module node whose edges
 * point only at the frozen platform table. No sibling file, and therefore no
 * PNG, can be fetched from a plugin package at runtime. Artwork must therefore
 * travel *inside* the bundle, as `data:` URIs.
 *
 * That is the whole reason this step exists: it trims each source PNG to its
 * ink bounding box, downscales it to twice its on-screen size (enough for a
 * 2x display, which is where the detail actually shows), re-encodes as WebP,
 * and emits `src/assets.generated.js` — the `ASSETS` table `src/theme.js`
 * reads.
 *
 * Usage:
 *   node tools/build-assets.mjs [--src <dir>] [--quality <n>]
 *
 * `--src` defaults to this package's own `assets/` directory; pass another path
 * to rebuild from fresh artwork without touching this file.
 */

import { createRequire } from 'node:module'
import { mkdir, readFile, stat, writeFile } from 'node:fs/promises'
import { homedir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const HERE = dirname(fileURLToPath(import.meta.url))
const PKG = resolve(HERE, '..')

/**
 * Load sharp, which is deliberately not a dependency of this package.
 *
 * It ships with the DSH profile rather than here, and a profile lives at a
 * machine-specific path — so try a local install first, then the profile
 * implied by `DSH_HOME`, and fail with something a reader can act on instead of
 * a bare module-resolution stack.
 *
 * @returns the sharp module.
 */
function loadSharp() {
  const profile = join(process.env.DSH_HOME ?? join(homedir(), '.dsh'), 'profiles', 'web', 'package.json')
  for (const anchor of [join(PKG, 'package.json'), profile]) {
    try {
      return createRequire(pathToFileURL(anchor))('sharp')
    } catch (error) { /* try the next anchor */ }
  }
  throw new Error('sharp is needed to rebuild the artwork. Install it here '
    + '(`npm install --no-save sharp`), or run this on a machine that has the DSH web profile.')
}

const sharp = loadSharp()

const argv = process.argv.slice(2)
const argOf = (name, fallback) => {
  const i = argv.indexOf(name)
  return i === -1 ? fallback : argv[i + 1]
}

/* The master artwork ships inside the repository, in `assets/`, so a fresh
   clone can rebuild without anything else checked out. `--src` still overrides
   it for rebuilding from a newer export. (It used to point at an absolute path
   in the template checkout, which made this script unrunnable from a clone.) */
const SRC_DIR = resolve(argOf('--src', join(PKG, 'assets')))
const QUALITY = Number(argOf('--quality', 80))
const OUT_JS = join(PKG, 'src', 'assets.generated.js')

/**
 * One artwork entry.
 *
 * `width` is the retained pixel width after trimming — chosen as 2x the largest
 * size the element is ever rendered at, so a HiDPI screen gets real detail and
 * a 1x screen downsamples harmlessly.
 *
 * `role` is documentation only; it names where the theme uses the image.
 */
const ART = [
  { id: 'chibi-sakiko', file: 'chibi-sakiko.png', width: 320, q: 78, role: 'bottom-right chibi (bob + duang + speech bubble)' },
  { id: 'avatar-sakiko', file: 'avatar-sakiko.png', width: 96, q: 80, role: 'assistant avatar' },
  { id: 'bow-blue', file: 'bow-blue.png', width: 128, q: 80, role: 'header bow' },
  { id: 'deco-topright', file: 'deco-topright.png', width: 460, q: 74, role: 'top-right ribbon cluster' },
  { id: 'deco-poem', file: 'deco-poem.png', width: 540, q: 74, role: 'poem + clef block' },
  { id: 'deco-roses', file: 'deco-roses.png', width: 480, q: 74, role: 'watercolour rose cluster' },
  { id: 'deco-notes', file: 'deco-notes.png', width: 140, q: 78, role: 'particle sprite sheet' },
  { id: 'side-sakiko-1', file: 'side-sakiko-1.png', width: 440, q: 74, role: 'sidebar portrait A' },
  { id: 'side-sakiko-2', file: 'side-sakiko-2.png', width: 440, q: 74, role: 'sidebar portrait B' },
  { id: 'side-sakiko-3', file: 'side-sakiko-3.png', width: 440, q: 74, role: 'sidebar portrait C' },
]

const kb = (n) => `${(n / 1024).toFixed(1)} KB`

/**
 * Trim, downscale, and encode one source image.
 * @param entry - One ART row.
 * @returns the encoded buffer plus the geometry actually produced.
 */
async function convert(entry) {
  const from = join(SRC_DIR, entry.file)
  await stat(from)
  const source = sharp(from)
  const meta = await source.metadata()

  /* `.trim()` drops the fully transparent border, so the retained geometry is
     the ink, not the canvas: placement in CSS then means what it says. */
  const trimmed = sharp(from).trim({ threshold: 1 })
  const probe = await trimmed.clone().toBuffer({ resolveWithObject: true })
  const { width: tw, height: th } = probe.info

  const scale = Math.min(1, entry.width / tw)
  const outW = Math.max(1, Math.round(tw * scale))
  const outH = Math.max(1, Math.round(th * scale))

  const data = await sharp(probe.data)
    .resize(outW, outH, { kernel: 'lanczos3', fit: 'fill' })
    .webp({ quality: entry.q ?? QUALITY, alphaQuality: 88, effort: 6, smartSubsample: true })
    .toBuffer()

  return {
    id: entry.id,
    role: entry.role,
    uri: `data:image/webp;base64,${data.toString('base64')}`,
    bytes: data.length,
    from: { w: meta.width, h: meta.height },
    ink: { w: tw, h: th },
    out: { w: outW, h: outH },
  }
}

const rows = []
for (const entry of ART) rows.push(await convert(entry))

const totalRaw = rows.reduce((n, r) => n + r.bytes, 0)

const banner = `/**
 * GENERATED FILE — do not edit.
 *
 * Produced by \`tools/build-assets.mjs\` from the sakiko-chat artwork. Each value
 * is a WebP \`data:\` URI, trimmed to the ink bounding box and downscaled to 2x
 * its rendered size. Rebuild with:
 *
 *     node tools/build-assets.mjs
 *
 * Artwork: 丰川祥子 / Togawa Sakiko, from the sakiko-chat template.
 */`

const entries = rows
  .map((r) => {
    const note = `  /* ${r.id} — ${r.role}; source ${r.from.w}x${r.from.h} -> ink ${r.ink.w}x${r.ink.h} -> ${r.out.w}x${r.out.h}, ${kb(r.bytes)} */`
    return `${note}\n  ${JSON.stringify(r.id)}: '${r.uri}',`
  })
  .join('\n')

const text = `${banner}
const ASSET_INFO = ${JSON.stringify(
  Object.fromEntries(rows.map((r) => [r.id, { w: r.out.w, h: r.out.h, bytes: r.bytes }])),
  null,
  2
)}

const ASSETS = {
${entries}
}
`

await mkdir(dirname(OUT_JS), { recursive: true })
await writeFile(OUT_JS, text, 'utf8')

console.log(`source      ${SRC_DIR}`)
console.log(`output      ${OUT_JS}`)
console.log(`quality     ${QUALITY}`)
console.log('')
console.log('id                 ink          out         bytes')
for (const r of rows) {
  console.log(
    `${r.id.padEnd(18)} ${`${r.ink.w}x${r.ink.h}`.padEnd(12)} ${`${r.out.w}x${r.out.h}`.padEnd(11)} ${kb(r.bytes)}`,
  )
}
console.log('')
console.log(`artwork total ${kb(totalRaw)}  ·  emitted ${kb(Buffer.byteLength(text))} of JS`)
