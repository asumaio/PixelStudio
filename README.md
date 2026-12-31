<p align="center"><img src="public/logo.svg" width="96" alt="Pixel Studio logo"></p>
<h1 align="center">Pixel Studio</h1>
<p align="center">Turn images into ready-to-paint pixel art for <b>wplace</b>, or for any palette you add.<br>
It runs entirely in your browser: your images are never uploaded.</p>

<p align="center"><b><a href="https://studio.asuma.site">Try it at studio.asuma.site</a></b> · <a href="https://ko-fi.com/asumaio">Buy me a coffee</a></p>

<p align="center">
  <a href="#examples">Examples</a> · <a href="#quick-start">Quick start</a> · <a href="#guide">Guide</a> · <a href="docs/wiki/README.md">Wiki</a> · <a href="#development">Development</a> · <a href="#deploy">Deploy</a> · <a href="CONTRIBUTING.md">Contributing</a>
</p>

![The Pixel Studio interface in the dark theme](docs/img/studio.png)

| Light theme                                                      | On a phone                                                               |
| ---------------------------------------------------------------- | ------------------------------------------------------------------------ |
| <img src="docs/img/light.png" width="640" alt="The light theme"> | <img src="docs/img/phone.png" width="200" alt="Pixel Studio on a phone"> |

## Why

Most converters either snap every pixel to the nearest colour, which muddies outlines, or dither everything, which looks like noise. Pixel Studio aims for something closer to hand-made work: solid colours, clean outlines, dots only where a shadow or a gradient needs them, and tools to fix by hand whatever is left.

## Community vote

[studio.asuma.site/vote](https://studio.asuma.site/vote/) shows two conversions of the same picture
and asks which is better. The votes show which settings people prefer, and the presets are tuned
from them. How it works and how to add pictures: [Community vote](docs/wiki/vote.md).

## Examples

All with the wplace palette. The two alternatives get the same size and the same light and colour adjustments as Pixel Studio. The settings below were picked by trying styles and dots on each image, which is the way to use the app.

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

`Anime` style · no dots · 320 px wide · saturation 100, brightness 108. Flat background, one red for the banner.

![Chat Noir poster: original, nearest colour, Floyd-Steinberg, Pixel Studio](docs/img/chat.png)

### Landscape print

`Portrait` style · dots in gradients · 440 px wide · smooth textures 3, even out areas 3. Regular dot patterns carry the gradient of the mountain and the mist.

![Red Fuji: original, nearest colour, Floyd-Steinberg, Pixel Studio](docs/img/fuji.png)

Diffusion dithering can look closer to the original from a distance, but it places almost every pixel differently from its neighbours. The solid patches and regular patterns of Pixel Studio are far easier to paint by hand.

## Quick start

1. **Open** an image: drag it in, click the drop area or press `Ctrl+V` (PNG, JPG, WebP or SVG).
2. Set the **width** in the **Size** panel.
3. Pick a **style**. Every card previews your own image.
4. **Adjust** it, and **touch up** what needs it.
5. **Export** the PNG, the painting guide or a wplace template.

## Guide

The [wiki](docs/wiki/README.md) explains every style, slider and tool in detail.

**Size** and **Style** are on the left, **Adjust** and **Colours used** on the right, the **Palette** at the bottom and the tools at the far left. Panels can be dragged to another side, resized, collapsed and hidden, and the layout is remembered. **Settings** changes the theme, highlight colour, control size, canvas background, starting width and language (English or European Portuguese).

### Size

The width in pixels. It matters more than any other setting: small art loses faces and text. New images start 256 pixels wide.

### Style

| Group         | Styles                                                                                                                                        | What they do                        |
| ------------- | --------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------- |
| Keep as it is | Reduce only, Dithered                                                                                                                         | resize the image and swap colours   |
| Redraw        | Automatic, Photo, Portrait, Drawing, Anime, Flag / logo, Checkerboard, Pop poster, Black & white, Stencil, Sticker, Dotted photo, Retro 8-bit | redraw it to suit the kind of image |

A new image starts on **Reduce only**: nothing changes but its size and colours.

![One character in the Anime, Checkerboard, Pop poster, Black & white, Stencil, Sticker and Retro 8-bit styles](docs/img/styles.png)

`Checkerboard` imitates hand-made pixel art: it mixes two paints in checkerboards and dots to get colours the palette does not have, and outlines shapes in a darker shade of their own colour. It suits anime and cartoon art; it is noisier on posters and very dark areas.

When you change a value the style reads **edited** and **Reset** takes the changes back. **Save as my style** keeps your own; styles can be exported and imported as a file.

### Adjust

Groups that show only the controls that change something with the current style:

- **Colour:** _Brightness_, _Saturation_, _Contrast_, _Soft skin_, _Open shadows_, _Black & white_, _Hue_, and how the closest colour is measured.
- **Dots:** **None**, **In gradients** (only where one colour turns into another) or **Whole image**, with the pattern, strength and dot colour. **Dots in some areas only** has a brush to add or remove them where you paint.
- **Detail:** _Even out areas_, _Smooth textures_, _Clean stray pixels_, _Keep details_, _Fine lines_, _Clean stroke_, _Enhance outlines_, _Sharpen_, _Blur_.
- **Tone curve:** lift or deepen shadows, midtones and highlights over the histogram of the image.
- **Background and border:** remove the background, make it a single colour, or add a sticker border.

For dark images raise _Brightness_ or _Open shadows_. For noisy photos raise _Smooth textures_ and _Clean stray pixels_.

### Edit only one area

Select with the rectangle (`V`), the lasso (`Q`) or the wand (`W`). Hold `Shift` to add more areas, `Ctrl` to take some away. While something is selected, the **Style** and **Adjust** panels work on that area only. **Done** (or `Ctrl+D`) goes back to the whole image.

A bar over the image has the direct actions:

| Action       | What it does to the selected pixels                 |
| ------------ | --------------------------------------------------- |
| Smooth       | removes isolated pixels                             |
| Paint, Erase | fills with the current colour, or makes transparent |
| Invert       | selects everything else                             |

Here the lasso went around the cat, **Invert** selected everything else, and the _Black & white_ slider turned only that to greys:

![The cat outlined with the lasso, with the selection toolbar](docs/img/selection.png)

![Before and after editing only the background](docs/img/area.png)

### Draw on top

Pencil, eraser, fill (optionally replacing a colour everywhere), dots brush, wand, line, rectangle, ellipse, mirror mode, and **text** that can be straight or follow an arc. **Crop** re-converts the kept part. Everything can be undone.

Press the compare button to slide between the original and the result, or hold `O` to see the original.

![Original and result side by side](docs/img/compare.png)

### Colours

Click a colour to paint with it. Double or right click it to leave it out of the conversion, or use **Free** to keep only the free colours. wplace is built in; **New** adds a palette of your own from a list of hex codes (use this for bplace, PixelCanvas or PixelPlanet). **Colours used** highlights where each one is.

### Export

![The Export window](docs/img/export.png)

- **Transparent PNG** at true size or enlarged.
- **.wplace template** that wplace places on the map.
- **Painting guide:** the grid with the number of each colour and a key.
- **Colour list** (CSV).
- **Clean up lone pixels** before exporting, and an estimate of the painting time, alone or as a team.

**File → Convert many images** converts several files with the style, palette and width in use and saves them as one zip.

**File → Save project** keeps the work to continue later; it is also autosaved.

![Detail of a painting guide: numbered pixels on a grid](docs/img/guide.png)

### Shortcuts

| Key                 | Action          | Key             | Action                   |
| ------------------- | --------------- | --------------- | ------------------------ |
| `H`                 | move            | `V` / `Q`       | rectangle / lasso select |
| `B` / `E`           | pencil / eraser | `L` `R` `C`     | line, rectangle, ellipse |
| `G` / `W`           | fill / wand     | `T` / `D` / `K` | text / dots / crop       |
| `I`                 | eyedropper      | `O` (hold)      | show the original        |
| `0`                 | fit to screen   | `F`             | maximise the canvas      |
| `Ctrl+Z` / `Ctrl+Y` | undo / redo     | `[` `]`         | brush size               |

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

- It works best on drawings, characters, flags, posters and prints. Photographs often need touch-ups; the `Dithered` style stays closest to the original, at the cost of more single dots to paint.
- Very dark scenes lose detail, because the wplace palette has few dark colours.
- Very large images take several seconds to convert; a small preview shows while you wait.
- Blurred upscaled pixel art is not detected.

## Licence

The code is under the [MIT licence](LICENSE). The fonts, the icons, the example images and the pictures of the community vote keep their own licences, listed below.

## Credits

- [Pixelify Sans](https://github.com/eifetx/Pixelify-Sans), SIL Open Font License 1.1 ([text](public/fonts/OFL.txt)), on the vote page.
- [Inter](https://github.com/rsms/inter), SIL Open Font License 1.1 ([text](public/fonts/OFL-Inter.txt)), in the editor.
- [Phosphor Icons](https://phosphoricons.com) (MIT).
- The flag example comes from [flag-icons](https://github.com/lipis/flag-icons) (MIT).
- Example images from Wikimedia Commons:
  - [Wikipe-tan](https://commons.wikimedia.org/wiki/File:Wikipe-tan_full_length.png) by Kasuga, [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0/). Downscaled; the converted versions in `docs/img/` are shared under the same licence.
  - [The Great Wave off Kanagawa](https://commons.wikimedia.org/wiki/File:Tsunami_by_hokusai_19th_century.jpg) and [Fine Wind, Clear Morning](https://commons.wikimedia.org/wiki/File:Red_Fuji_southern_wind_clear_morning.jpg) by Katsushika Hokusai, public domain.
  - [Tournée du Chat Noir](https://commons.wikimedia.org/wiki/File:Th%C3%A9ophile-Alexandre_Steinlen_-_Tourn%C3%A9e_du_Chat_Noir_de_Rodolphe_Salis_(Tour_of_Rodolphe_Salis%27_Chat_Noir)_-_Google_Art_Project.jpg) by Théophile Steinlen, public domain. Margins cropped.
- Pictures in the community vote: public domain, CC0 or Creative Commons. Author, licence and source of each are in [`vote/images.json`](vote/images.json); converted versions of CC BY-SA pictures are shared under the same licence.

Not affiliated with wplace, bplace, PixelCanvas or PixelPlanet.
