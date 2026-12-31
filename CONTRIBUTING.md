# Contributing

Thanks for helping. For larger changes, open an issue first so we can agree on the approach.

## Setup

```sh
npm install
npx playwright install chromium
npm run dev
```

## Branches and pull requests

`main` is what runs on the live site, so it only receives finished work.

1. Branch from an up-to-date `main`, named after the change: `feat/…`, `fix/…`, `perf/…`, `ui/…`, `docs/…` or `chore/…`.
2. Keep one subject per branch, so that it can be reviewed and reverted on its own.
3. Open a pull request. CI runs the lint, the type check and all the tests.
4. Merge with **Squash and merge** once CI passes, then delete the branch.

The weekly community vote workflow also commits its pictures to `main`.

## How a conversion works

1. `createJob()` (`src/convert/job.ts`) draws the image larger than the result and builds a request.
2. The request goes to a Web Worker, which calls `convertImage()` (`src/engine/convert.ts`).
3. The engine takes one of four paths:
   - `painter/` paints by zones (drawings, anime, stickers);
   - `flat/` handles flags and logos;
   - `regions/` smooths textures away and chooses the paints of the whole picture at once
     (the Photo and Portrait presets);
   - `pipeline/` applies filters and then chooses colours (the other Smooth presets).
4. `showResult()` removes the background or adds a border, then applies dithering (`src/dither/`).
5. Hand edits are stored apart (`state.edits`) on top of that result.

Images are flat arrays: pixel `i` is at `x = i % width`, `y = (i / width) | 0`. A result holds palette indices, `-1` meaning empty. Fixed values of the algorithms live in `src/engine/tuning.ts`.

## Conventions

- One concern per file, `kebab-case` file names. Biome formats the code.
- `src/engine/` never touches the DOM.
- The shared state of the app is `state` (`src/state.ts`).
- Settings are saved in styles and projects. If you rename one, add the old name to `LEGACY_SETTING_NAMES` in `src/settings/settings.ts`.
- To add a game, add its palette to `src/palette/games.ts`. To add a style, add an entry to `src/settings/presets.ts`.
- Code, comments and interface are in English. Commit and PR titles say what changes, for example `fix(engine): keep thin outlines`.

## Tests

`tests/unit/engine.test.ts` pins the exact output of the engine on generated images. If it fails, your change altered how images are converted. When that is intended, compare real images before and after, then update the reference with `npm test -- -u`.

TypeScript `strict` mode is still off; tightening types file by file is a welcome contribution.
