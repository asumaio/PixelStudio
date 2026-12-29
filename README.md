<p align="center"><img src="site/assets/logo.svg" width="96" alt="Pixel Studio logo"></p>
<h1 align="center">Pixel Studio</h1>
<p align="center">Turn images into ready-to-paint pixel art for <b>wplace</b>, <b>bplace</b>, <b>PixelCanvas</b> and <b>PixelPlanet</b>.<br>
It runs entirely in your browser: your images are never uploaded.</p>

![The Pixel Studio interface](docs/img/studio.png)

## Why

Most converters either snap every pixel to the nearest colour, which muddies outlines, or dither everything, which looks like noise.
Pixel Studio aims for something closer to hand-made work: solid colours, clean outlines, and dots only where a shadow or a gradient needs them.

Same image, same size, same wplace palette:

![Mascot: original, nearest colour, Floyd-Steinberg, Pixel Studio](docs/img/mascot.png)

![Sunset: original, nearest colour, Floyd-Steinberg, Pixel Studio](docs/img/sunset.png)

![Flag of Portugal: original, nearest colour, Floyd-Steinberg, Pixel Studio](docs/img/flag.png)

## Features

- **Styles with a live preview** of your image: automatic, flag/logo, drawing, anime, photo, portrait, pop poster, black and white, stencil, sticker and more. Save, export and import your own.
- **Finish:** solid colours, artist shading (dots only in shadows) or classic dithering, over the whole image or painted into chosen areas.
- **Palettes:** wplace (free or all colours), PixelPlanet (Earth and Moon), PixelCanvas, or your own hex list (use this for bplace).
- **Pixel art aware:** detects upscaled pixel art and brings it back to its true size.
- **Touch-up tools:** pencil, eraser, fill, wand, selection with filters, shapes, pixel text, crop, undo/redo.
- **Export:** transparent PNG, painting guide with grid and numbers, colour list (CSV), project file.
- **Planning:** pixel count and painting time, alone or as a team.
- **Autosave**, so you can resume where you left off.

## How to use

1. **Open** an image: drag it in, click the drop area or press Ctrl+V (PNG, JPG, WebP or SVG).
2. **Choose a size** (width in pixels) and the **game** at the top.
3. **Pick a style.** "Automatic" is a good start.
4. **Touch up** if needed.
5. **Export** the PNG or the painting guide.

For flags and logos, use an SVG or a large PNG: details that are not in the source cannot be recovered.

| Key | Action | Key | Action |
|---|---|---|---|
| `H` | move | `V` / `Q` | rectangle / lasso select |
| `B` / `E` | pencil / eraser | `L` `R` `C` | line, rectangle, ellipse |
| `G` / `W` | fill / wand | `T` / `D` / `K` | text / dots / crop |
| `I` | eyedropper | `O` (hold) | show the original |
| `Ctrl+Z` / `Ctrl+Y` | undo / redo | `?` | all shortcuts |

## Run locally

No build step and no dependencies. Serve the `site` folder with any static server:

```sh
python -m http.server 8080 -d site
```

Then open <http://localhost:8080>. Opening `site/index.html` directly also works, but the page freezes while converting.

## Deploy to a VPS

It is a static site. With Nginx on Debian or Ubuntu:

```sh
sudo git clone <this-repository-url> /var/www/pixel-studio
sudo cp /var/www/pixel-studio/deploy/nginx.conf /etc/nginx/sites-available/pixelstudio
sudo nano /etc/nginx/sites-available/pixelstudio   # set your domain
sudo ln -s /etc/nginx/sites-available/pixelstudio /etc/nginx/sites-enabled/
sudo nginx -t && sudo systemctl reload nginx
sudo certbot --nginx -d example.com                # HTTPS
```

To update: `sudo git -C /var/www/pixel-studio pull`.

## Project layout

```
site/                 the website (the only folder to publish)
  index.html
  css/  assets/
  js/engine/          conversion, runs in a Web Worker
  js/app/             interface
    core/             conversion jobs and dithering
    data/             palettes and styles
    editor/           view, tools, selection, text
    io/               open and export
docs/                 README images and the script that builds them
tests/                end-to-end test
deploy/               Nginx config
```

The scripts are plain (not ES modules) and share one scope, so their order in `index.html` matters. The engine file list is also in `js/engine/worker.js`.

## Development

```sh
npm install
npx playwright install chromium
npm test          # end-to-end test
npm run images    # rebuild the README images
```

## Limits

- Real photos, especially small faces, may need a few touch-ups.
- Very dark scenes lose detail, because the game palettes have few dark colours.
- Very large images are slow to convert.
- Blurred upscaled pixel art is not detected.

## Credits

- [Pixelify Sans](https://github.com/eifetx/Pixelify-Sans), SIL Open Font License 1.1 ([text](site/assets/fonts/OFL.txt)).
- The flag example comes from [flag-icons](https://github.com/lipis/flag-icons) (MIT).

Not affiliated with wplace, bplace, PixelCanvas or PixelPlanet.
