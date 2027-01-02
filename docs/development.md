# Development

TypeScript, built with [Vite](https://vite.dev). No framework and no runtime dependencies. Needs Node.js 22.19 or newer.

```sh
npm install
npm run dev        # http://localhost:5173, reloads on every change
npm run build      # type check and production build in dist/
```

| Command            | What it does                                           |
| ------------------ | ------------------------------------------------------ |
| `npm run lint`     | [Biome](https://biomejs.dev): lint and format check    |
| `npm run format`   | fix what Biome can fix                                 |
| `npm test`         | unit tests (Vitest), including the exact engine output |
| `npm run test:e2e` | builds and drives the app in Chromium                  |
| `npm run images`   | rebuilds the README and wiki images                    |
| `npm run build:wasm` | recompiles the WebAssembly, only after editing the C  |

The browser tests need Chromium once: `npx playwright install chromium`.

## Source layout

```
src/
  engine/       conversion: pixels in, palette indices out; never touches the DOM
    wasm/       the inner loops in C, compiled to WebAssembly
  app/          everything around the engine
    editor/     canvas, tools, selection, crop
    convert/    turns the current image and settings into engine jobs
    dither/     dot patterns applied on top of the result
    palette/    the colours of each game
    settings/   styles and the side panel
    styles/     CSS
    io/         opening and analysing images
    storage/    what is saved in the browser
    export/     PNG, painting guide, wplace template, projects
    text/       the pixel text tool
    ui/         buttons, panels, keyboard, icons
  vote/         the community vote page
  tuned.json    preset values chosen by the community vote
```

## How a conversion works

1. `createJob()` (`src/app/convert/job.ts`) draws the image larger than the result and builds a request.
2. `src/app/convert/runner.ts` sends the request to a Web Worker, which calls `convertImage()` (`src/engine/convert.ts`). The worker is kept between conversions, and the last few results are remembered (`cache.ts`). Style previews are drawn by several single-core workers side by side.
3. The engine takes one of three paths:
   - `painter/` paints by zones (drawings, anime, stickers);
   - `flat/` handles flags and logos;
   - `pipeline/` applies filters and then chooses colours (photos).
4. `showResult()` removes the background or adds a border, then applies dithering (`src/app/dither/`).
5. Hand edits are stored apart (`state.edits`) on top of that result.

Images are flat arrays: pixel `i` is at `x = i % width`, `y = (i / width) | 0`. A result holds palette indices, `-1` meaning empty. Fixed values of the algorithms live in `src/engine/tuning.ts`.

## WebAssembly

The heaviest loops are in `src/engine/wasm/kernels.c`; `kernels.ts` calls them. The compiled module, `kernels.wasm.ts`, is committed, so building and testing need no C compiler. After editing the C file, run `npm run build:wasm` (needs clang with `wasm-ld`) and commit the result.

- Results must match bit for bit, so never enable fast math or fused float operations.
- Values from `tuning.ts` are passed to the kernels as arguments.

## Conventions

- One concern per file, `kebab-case` file names. Biome formats the code.
- `src/engine/` never touches the DOM.
- The shared state of the app is `state` (`src/app/state.ts`).
- Settings are saved in styles and projects. If you rename one, add the old name to `LEGACY_SETTING_NAMES` in `src/app/settings/settings.ts`.
- wplace is the only built-in palette (`src/app/palette/games.ts`). To add a style, add an entry to `src/app/settings/presets.ts` and list it in `STYLE_GROUPS`.
- Code, comments and interface are in English. Every new phrase of the interface also needs its Portuguese one in `src/app/ui/pt.ts`. Commit and PR titles say what changes, for example `fix(engine): keep thin outlines`.

## Tests

`tests/unit/engine.test.ts` pins the exact output of the engine on generated images. If it fails, your change altered how images are converted. When that is intended, compare real images before and after, then update the reference with `npm test -- -u`.

TypeScript `strict` mode is still off; tightening types file by file is a welcome contribution.
