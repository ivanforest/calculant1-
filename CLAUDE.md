# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

CALCULANT1 is an offline-capable PWA (UI in Spanish) that converts and sums land areas between hectares, m² and the mixed format `X ha + yyyy m²`.

## Commands

There is no build step, package manager, linter or test suite. Service workers need HTTP, so serve the folder rather than opening the file:

```
python3 -m http.server 8000
```

To check the parser without a browser, evaluate the functions from `index.html` in Node:

```
node -e "const h=require('fs').readFileSync('index.html','utf8');eval(h.slice(h.indexOf('function normalizeNumStr'),h.indexOf('async function copyText'))+';globalThis.p=parseAutoToSqm');console.log(p('2 ha + 345 m²'))"
```

## Architecture

All markup, CSS and JavaScript are in `index.html`.

- **Integer m² is the canonical unit.** `parseAutoToSqm` turns any input into whole m²; `toHaDecimalString` and `toMixedString` only format it. Sums are done in m², never on formatted strings.
- **Mixed format** always pads the m² part to 4 digits (`2 ha + 0345 m²`).
- **Parsing:** the mixed pattern (integer ha only) is tried first, then an explicit unit, then the `hintUnit` selector. With neither, an integer is read as m² and a decimal as ha. A lone comma or dot is a decimal separator, so `3.456` is 3.456 ha, not 3,456 m².
- **List state** lives in memory only (`state.items`) and is lost on reload.

## Service worker

`service-worker.js` is cache-first with no revalidation. After changing any cached file, bump the cache name `calculant1-classic-v1` in **both** places it appears (install and activate), or installed users keep the old version. Add new assets to the `addAll` list.

## Known bug

Plain `m²` input is misread: `²` is normalized to `2`, and the number extraction then keeps the 2 from `m2`. `3456 m²` gives 34562 and `100 m2` gives 1002. Inputs without a unit, in ha, or in the mixed format are not affected.
