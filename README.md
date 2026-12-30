<p align="center"><img src="public/logo.svg" width="96" alt="Pixel Studio logo"></p>
<h1 align="center">Pixel Studio</h1>
<p align="center">Turn images into ready-to-paint pixel art for <b>wplace</b>, <b>bplace</b>, <b>PixelCanvas</b> and <b>PixelPlanet</b>.<br>
It runs entirely in your browser: your images are never uploaded.</p>

<p align="center"><b><a href="https://studio.asuma.site">Try it at studio.asuma.site</a></b> · <a href="https://ko-fi.com/asumaio">Buy me a coffee</a></p>

<p align="center">
  <a href="#examples">Examples</a> · <a href="#quick-start">Quick start</a> · <a href="#guide">Guide</a> · <a href="docs/wiki/README.md">Wiki</a> · <a href="#development">Development</a> · <a href="#deploy">Deploy</a> · <a href="CONTRIBUTING.md">Contributing</a>
</p>

![The Pixel Studio interface](docs/img/studio.png)

## Why

Most converters either snap every pixel to the nearest colour, which muddies outlines, or dither everything, which looks like noise. Pixel Studio aims for something closer to hand-made work: solid colours, clean outlines, dots only where a shadow or a gradient needs them, and tools to fix by hand whatever is left.

## Community vote

[studio.asuma.site/vote](https://studio.asuma.site/vote/) shows two conversions of the same picture
and asks which is better. The votes show which settings people prefer, and the presets are tuned
from them. How it works and how to add pictures: [Community vote](docs/wiki/vote.md).

## Examples

All with the wplace palette. The two alternatives get the same size and the same light and colour adjustments as Pixel Studio. The settings below were picked by trying styles and shading on each image, which is the way to use the app.

### Character with a transparent background

`Checkerboard` style · 320 px wide · saturation 110, brightness 106. Pairs of palette colours in dot patterns give the hair and skin tones that no single colour has.

![Anime character: original, nearest colour, Floyd-Steinberg, Pixel Studio](docs/img/anime.png)

### Flag

`Flag / logo` style · 440 px wide. The thin black outlines survive.

![Flag of Portugal: original, nearest colour, Floyd-Steinberg, Pixel Studio](docs/img/flag.png)

### Woodblock print

`Checkerboard` style · 440 px wide · saturation 110, brightness 106. Dot patterns give the soft cream of the sky.

![The Great Wave: original, nearest colour, Floyd-Steinberg, Pixel Studio](docs/img/wave.png)

### Poster

`Anime` style · solid colours · 320 px wide · saturation 100, brightness 108. Flat background, one red for the banner.

![Chat Noir poster: original, nearest colour, Floyd-Steinberg, Pixel Studio](docs/img/chat.png)

### Landscape print

`Portrait` style · artist shading · 440 px wide · smooth textures 3, even out areas 3. Regular dot patterns carry the gradient of the mountain and the mist.

![Red Fuji: original, nearest colour, Floyd-Steinberg, Pixel Studio](docs/img/fuji.png)

Diffusion dithering can look closer to the original from a distance, but it places almost every pixel differently from its neighbours. The solid patches and regular patterns of Pixel Studio are far easier to paint by hand.

## Quick start

1. **Open** an image: drag it in, click the drop area or press `Ctrl+V` (PNG, JPG, WebP or SVG).
2. Choose the **game** at the top and the **width** in pixels.
3. Pick a **method** and a **preset**, then the **shading**.
4. **Touch up** what needs it.
5. **Export** the PNG or the painting guide.

## Guide

The [wiki](docs/wiki/README.md) explains every style, slider and tool in detail.

The **Convert** tab goes from the big choice to the small ones.

### 1. Size

The width in pixels. It matters more than any other setting: small art loses faces and text.

### 2. Method and preset

The **method** is how the image is converted. Each card previews it on your own image. **Automatic** picks a method and a preset from what the image looks like, but it is only a starting point: try them.

| Method       | What it does                                    | Presets                                                                                             |
| ------------ | ----------------------------------------------- | --------------------------------------------------------------------------------------------------- |
| Painted      | fills whole areas with one colour, like by hand | Anime, Drawing, Sticker                                                                             |
| Smooth       | keeps gradients and texture                     | Photo, Portrait, Faithful, Pop poster, Black and white, 2-tone stencil, Dithered photo, Retro 8-bit |
| Checkerboard | mixes two colours in dot patterns               | Checkerboard                                                                                        |
| Flat         | few flat colours and thin outlines              | Flag / logo                                                                                         |

A **preset** is a set of values for the shading and the fine-tuning below it.

![One character in the Anime, Checkerboard, Pop poster, Black and white, 2-tone stencil, Sticker and Retro 8-bit presets](docs/img/styles.png)

`Checkerboard` imitates hand-made pixel art: it mixes two paints in checkerboards and dots to get colours the palette does not have, and outlines shapes in a darker shade of their own colour. It suits anime and cartoon art; it is noisier on posters and very dark areas.

When you change a value the preset reads **Custom**, the changed values get a dot, and **Reset** takes them back. **Save as preset** keeps your own, under its method; presets can be exported and imported as a file.

### 3. Shading

- **None:** solid colours only, the easiest to paint.
- **Transitions:** dot patterns only where one colour turns into another. Skin stays smooth with the Painted method.
- **Whole image:** dots wherever a mix of two colours gets closer to the original.

With dots on you can choose the pattern, the strength and the dot colour. **Dots in some areas only** has a brush to add or remove dots just where you paint.

### Fine-tune

Three groups, closed by default. They show only the controls that change something with the current method:

- **Colour:** _Brightness_, _Saturation_, _Contrast_, _Soft colours_ (skin), _Open shadows_, _Black and white_.
- **Detail:** _Even out areas_, _Smooth textures_, _Clean stray pixels_, _Keep details_, _Fine lines_, _Clean stroke_, _Enhance outlines_.
- **Background and border:** remove the background, make it a single colour, or add a sticker border.

For dark images raise _Brightness_ or _Open shadows_. For noisy photos raise _Smooth textures_ and _Clean stray pixels_.

### Edit only one area

Select with the rectangle (`V`) or draw around something with the lasso (`Q`). A bar appears with actions that change **only the selection**:

| Action                                             | What it does to the selected pixels                 |
| -------------------------------------------------- | --------------------------------------------------- |
| Lighten, Darken, + Colour, − Colour, Contrast, B/W | converts them again with that adjustment            |
| Simplify                                           | fewer, larger patches of colour                     |
| Smooth                                             | removes isolated pixels                             |
| Add dots, Remove dots                              | turns the shading on or off there                   |
| Apply style…                                       | converts just that area with another style          |
| Paint, Erase                                       | fills with the current colour, or makes transparent |
| Invert                                             | selects everything else                             |

Here the lasso went around the cat, **Invert** selected everything else, and **B/W** turned only that to greys:

![The cat outlined with the lasso, with the selection toolbar](docs/img/selection.png)

![Before and after editing only the background](docs/img/area.png)

### Draw on top

Pencil, eraser, fill (optionally replacing a colour everywhere), wand (selects an area of one colour), line, rectangle, ellipse, mirror mode, and **text** that can be straight or follow an arc. **Crop** re-converts the kept part. Everything can be undone.

Press the compare button to slide between the original and the result, or hold `O` to see the original.

![Original and result side by side](docs/img/compare.png)

### Colours

Click a colour to paint with it. Double or right click it to leave it out of the conversion, or use **Free** to keep only the free colours. Palettes: wplace, PixelPlanet (Earth and Moon), PixelCanvas, or your own hex list (use this for bplace). The list of **used colours** highlights where each one is.

### Export and plan

- **Transparent PNG** at true size or enlarged.
- **.wplace template** that wplace places on the map.
- **Painting guide:** the grid with the number of each colour and a key.
- **Colour list** (CSV) and **project file** to continue later. The work is also autosaved.
- **Clean up lone pixels** before exporting.
- The **Plan** tab counts the pixels and estimates the painting time, alone or as a team.

![Detail of a painting guide: numbered pixels on a grid](docs/img/guide.png)

### Shortcuts

| Key                 | Action          | Key             | Action                   |
| ------------------- | --------------- | --------------- | ------------------------ |
| `H`                 | move            | `V` / `Q`       | rectangle / lasso select |
| `B` / `E`           | pencil / eraser | `L` `R` `C`     | line, rectangle, ellipse |
| `G` / `W`           | fill / wand     | `T` / `D` / `K` | text / dots / crop       |
| `I`                 | eyedropper      | `O` (hold)      | show the original        |
| `Ctrl+Z` / `Ctrl+Y` | undo / redo     | `?`             | all shortcuts            |

## Development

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
| `npm run images`   | rebuilds the README images                             |

```
src/
  engine/    conversion: pixels in, palette indices out (runs in a Web Worker)
  editor/    canvas, tools, selection, crop
  convert/   turns the current image and settings into engine jobs
  dither/    dot patterns applied on top of the result
  palette/   the colours of each game
  settings/  styles and the side panel
  io/        opening and analysing images
  export/    PNG, painting guide, wplace template, projects
  text/      the pixel text tool
  ui/        buttons, keyboard, icons
```

## Deploy

The build in `dist/` is a static site, so any web server can host it.

The files in `deploy/` run it on an Ubuntu server with [Caddy](https://caddyserver.com): a small Node server on `127.0.0.1:4180` as a sandboxed systemd service, and a timer that rebuilds it within a couple of minutes of a push to `main`. Change the domain and repository at the top of `deploy/install.sh` and in `deploy/Caddyfile`, then on the server:

```bash
curl -fsSLO https://raw.githubusercontent.com/asumaio/PixelStudio/main/deploy/install.sh
sudo bash install.sh
```

Follow updates with `journalctl -u pixelstudio-update`. A push never changes the update script or the systemd units installed on the server; run `install.sh` again for that.

## Limits

- It works best on drawings, characters, flags, posters and prints. Photographs often need touch-ups; the `Faithful` preset (under `Smooth`) stays closest to the original, at the cost of more single dots to paint.
- Very dark scenes lose detail, because the game palettes have few dark colours.
- Very large images take several seconds to convert; a small preview shows while you wait.
- Blurred upscaled pixel art is not detected.

## Licence

The code is under the [MIT licence](LICENSE). The font, the example images and the pictures of the community vote keep their own licences, listed below.

## Credits

- [Pixelify Sans](https://github.com/eifetx/Pixelify-Sans), SIL Open Font License 1.1 ([text](public/fonts/OFL.txt)).
- The flag example comes from [flag-icons](https://github.com/lipis/flag-icons) (MIT).
- Example images from Wikimedia Commons:
  - [Wikipe-tan](https://commons.wikimedia.org/wiki/File:Wikipe-tan_full_length.png) by Kasuga, [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0/). Downscaled; the converted versions in `docs/img/` are shared under the same licence.
  - [The Great Wave off Kanagawa](https://commons.wikimedia.org/wiki/File:Tsunami_by_hokusai_19th_century.jpg) and [Fine Wind, Clear Morning](https://commons.wikimedia.org/wiki/File:Red_Fuji_southern_wind_clear_morning.jpg) by Katsushika Hokusai, public domain.
  - [Tournée du Chat Noir](https://commons.wikimedia.org/wiki/File:Th%C3%A9ophile-Alexandre_Steinlen_-_Tourn%C3%A9e_du_Chat_Noir_de_Rodolphe_Salis_(Tour_of_Rodolphe_Salis%27_Chat_Noir)_-_Google_Art_Project.jpg) by Théophile Steinlen, public domain. Margins cropped.
- Pictures in the community vote: public domain, CC0 or Creative Commons. Author, licence and source of each are in [`vote/images.json`](vote/images.json); converted versions of CC BY-SA pictures are shared under the same licence.

Not affiliated with wplace, bplace, PixelCanvas or PixelPlanet.
