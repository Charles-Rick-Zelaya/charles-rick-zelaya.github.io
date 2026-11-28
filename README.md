# CÔS Concept Store — visual guide

A static, dependency-free website about **CÔS Concept Store** (Plaza Ciudad Nueva, Tegucigalpa, Honduras):
a concept store that gathers 14 local brands under one roof.

Live at **https://charles-rick-zelaya.github.io/**

It is an independent guide built from the store's public Instagram. Product photos and brand names belong
to their respective stores.

## What is in it

- **Intro** — a loading pill fills with real progress, stretches into the navigation dock and lands at the bottom.
- **Vitrina** — an endless, draggable, curved wall of product tiles (CSS 3D, no WebGL).
- **Manifesto** — a sentence that lights up word by word as you scroll, with product cut-outs between the words.
- **Categories** — five panels that scroll sideways on desktop and stack like cards on phones.
- **Directory** — the 14 stores under the "roof" of the logo; each one opens a sheet with its products.
- **Sorprendeme** — a button in the dock that deals a random product.
- **Visit** — address, opening hours and a live open/closed status in Honduras time.

## Run it

Open `index.html` in a browser. No build step and no server are required; it also works from `file://`.

## Structure

```
index.html            page markup (store list is injected for no-JS visitors)
css/styles.css        all styles
js/app.js             behaviour (classic script, no dependencies)
js/catalog.js         generated data: stores, categories, products
assets/p/             product images, 400 px and 800 px WebP with alpha
assets/brand/         wordmark, favicon, leaf textures, share image
assets/fonts/         Instrument Serif, Jost, DM Mono (SIL Open Font License)
tools/                build and test scripts
```

## Rebuild the data and images

The source is a folder of 1200 px transparent PNGs plus `productos.csv` (store, file, product, brand, origin, post).

```
python3 -I tools/build.py --src ~/Desktop/COS-Productos   # images + js/catalog.js + injected markup
python3 -I tools/build.py --skip-images                   # data only
python3 -I tools/make_logo.py                             # wordmark and favicon
python3 -I tools/make_leaves.py                           # olive-leaf textures
```

Store copy, categories and opening hours live in `tools/stores.py`. Requires Python 3 with Pillow.

## Test

`tools/shot.mjs` drives a headless Chrome over the DevTools protocol (Node 22+, no packages):

```
"/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" --headless=new --remote-debugging-port=9333 \
  --user-data-dir=/tmp/cos-chrome about:blank &
node tools/shot.mjs "file://$PWD/index.html" .work/shots --steps='[["wait",5600],["shot","hero"]]'
node tools/shot.mjs "file://$PWD/index.html" .work/shots --mode=mobile --steps='[["wait",5600],["shot","hero-mobile"]]'
```

It reports console errors and failed requests, and can scroll, drag, tap, record the intro frame by frame and measure FPS.

## Publishing

The site is served by GitHub Pages from the `main` branch of this repository, so every push to `main` goes live.
`.nojekyll` tells Pages to serve the files as they are.

## Notes

- The share image and canonical URL in `index.html` point to `https://charles-rick-zelaya.github.io/`; update them if the site moves.
- The wordmark is a vector redraw made from the store's 150 px Instagram avatar. Replace
  `assets/brand/cos-wordmark.svg` if the original artwork is available.
- Photos marked "Foto de referencia" show the same or an equivalent piece photographed by another seller.
