<p align="center"><img src="public/logo.svg" width="96" alt="Pixel Studio logo"></p>
<h1 align="center">Pixel Studio</h1>
<p align="center">Turn images into ready-to-paint pixel art for <b>wplace</b>, or for any palette you add.<br>
It runs entirely in your browser: your images are never uploaded.</p>

<p align="center"><b><a href="https://studio.asuma.site">Try it at studio.asuma.site</a></b> · <a href="docs/wiki/README.md">Wiki</a> · <a href="https://ko-fi.com/asumaio">Buy me a coffee</a></p>

![The Pixel Studio interface in the dark theme](docs/img/studio.png)

## What it does

- **Converts** with solid colours, clean outlines and dots only where they help, in styles that preview your own image.
- **Lets you fix the rest:** edit one area on its own, draw, add text and crop.
- **Converts many images** at once into one zip, in English or European Portuguese.
- **Exports** a PNG, a numbered painting guide, a colour list or a `.wplace` template.

![Anime character: original, nearest colour, Floyd-Steinberg, Pixel Studio](docs/img/anime.png)

<sub>[Wikipe-tan](https://commons.wikimedia.org/wiki/File:Wikipe-tan_full_length.png) by Kasuga, [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0/). [More examples](docs/wiki/examples.md).</sub>

## How to use it

1. **Open** an image: drag it in, click the drop area or press `Ctrl+V`.
2. Set the **width**.
3. Pick a **style** and adjust what needs it.
4. **Export**.

The [wiki](docs/wiki/README.md) explains every style, slider and tool.

## Run it locally

Needs Node.js 22.19 or newer.

```sh
npm install
npm run dev
```

## More

[Development](docs/development.md) · [Deploy](docs/deploy.md) · [Community vote](docs/vote.md) · [Contributing](CONTRIBUTING.md) · [Changelog](CHANGELOG.md)

The code is under the [MIT licence](LICENSE). Fonts, icons and pictures keep their own licences: see [Credits](docs/credits.md).

Not affiliated with wplace, bplace, PixelCanvas or PixelPlanet.
