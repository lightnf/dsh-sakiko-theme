[中文](README.md) · **English**

# gallery — put your own artwork here

Images in this folder **replace** the portraits and the chibi the theme ships
with. Drop them in and reload; there is no build step.

## How

```
gallery/
├── portraits/          sidebar portraits — one file each, any name
│   ├── 01.webp
│   ├── 02.png
│   └── 03.jpg
└── chibi.png           the bottom-right chibi — fixed basename
```

1. Drop images into `gallery/portraits/`, and/or one named `gallery/chibi.png`
2. **Reload the page** (F5)

**One portrait is picked at random per page load**, and two reloads in a row
never show the same one. **To change how many there are, add or remove files** —
that is the whole mechanism.

An empty folder — or no folder at all — means the theme uses the three portraits
and the chibi built into the package, exactly as if this folder did not exist.

## Formats

`.png` `.jpg` `.jpeg` `.webp` `.avif` `.gif` `.svg`

**Animated GIF and SVG are a bad idea for a portrait** — a GIF moves (and steals
all the attention), and SVG scales differently from a bitmap.

## Suggested sizes

| Use | Size | Why |
|---|---|---|
| Portrait | **440–520px wide**, transparent PNG or WebP | Display width equals the sidebar width, 264–420px; this is sized for a 2× screen |
| Chibi | **around 320px wide** | Rendered at 150px |

- The portrait is **bottom-aligned**, so crop away the surrounding whitespace
  first — empty margins count toward the height and make the character look
  smaller and sit too high.
- Bigger files load slower. Anything over 1 MB is worth compressing; converting
  to WebP usually cuts 70%.
- The fade that dissolves her head into the session list is drawn by the theme —
  **do not paint it into the image**.

## Going back

Empty the folder to return to the built-in art. To override only one thing, place
only that one: `portraits/` without `chibi.*` gives you your portraits and the
built-in chibi.

## How it reaches the browser

A plugin package only serves `client.js`, so these images are **not** bundled in.
The host half registers a `/sakiko-theme` route that serves this `gallery/`
directory — and nothing else. Paths are resolved and checked against the gallery
directory, and the extension list is a whitelist. See the main
[README](../README.en.md) for the details.
