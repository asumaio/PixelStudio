# Changelog

## Unreleased

### Changed

- Conversions are about 1.3 to 3 times faster and give the same pixels as before: the heavy loops now run in WebAssembly, style previews are drawn side by side after the image, and going back to a recent style is immediate.
- The source code is split into the engine (`src/engine/`) and the app (`src/app/`).
- New interface: Size and Style on the left, Adjust on the right, Palette below, and the canvas controls over the canvas.
- Panels can be moved, resized, collapsed and hidden. The layout is remembered.
- New logo: layers, the original behind and the pixels in front.
- A new image starts on **Reduce only** instead of **Automatic**.
- The methods and presets are now one list of styles with previews.
- wplace is the only built-in palette. Projects made with another game open with its colours as a custom palette.
- New images start 256 pixels wide.
- The painting time is in the Export window.
- **Reduce only** and **Dithered** choose closer colours (OKLab and CIEDE2000 instead of redmean) and clean up stray pixels. Images look different from before; **Closest colour by → Redmean** and **Clean stray pixels 0** give the old result.

### Added

- Custom palettes with a name, saved in the browser and inside projects.
- The interface in European Portuguese, chosen from the browser's language or in Settings.
- **Convert many images** in the File menu: the style, palette and width in use, saved as one zip.
- A tone curve over the histogram of the image, and Hue, Sharpen and Blur.
- **Closest colour by**: eight ways of measuring which paint is closest.
- Dot patterns: halftone, multi-colour mix (Yliluoma), Jarvis, Stucki, Burkes and two-row Sierra, and alternating direction for diffusion.
- Settings: theme, highlight colour, control size, canvas background, starting width and position of the tools.

### Removed

- The community vote: the page at `/vote/`, its server API and the weekly workflow.

## 1.0.0 - 2026-12-30

### Fixed

- Controls that would change nothing with the current image and settings are now hidden.
- Dithering now changes the image with every method; it did nothing with Painted, Flat and Faithful.
- The shading buttons are named after where the dots go: **Transitions** and **Whole image**.
- Comparing with the original: it now shows sharp, one pixel for each pixel of the art, instead of blurred.

### Added

- Select, Lasso and Wand build up a selection: Shift adds to it, Ctrl (Cmd) removes from it.
- MIT licence.
- Dithering patterns: Sierra, Sierra Lite, blue noise and a 16×16 ordered one.
- **Where** option for dithering: keep the dots to smooth areas, so that edges stay clean.
- `.wplace` template export, placed by a wplace link or by tile and pixel coordinates.
- A small preview while a large image converts.

### Changed

- With an area selected, the Convert tab now works on that area only, with the same methods, presets, shading and sliders. It replaces the separate Lighten, Darken, Colour, Contrast, B/W, Simplify, dots and style buttons.
- Discord button in the header, next to a new Ko-fi button, both as pixel icons in the style of the other buttons.
- Simpler top bar: opening and saving are in a **File** menu.
- The community vote is offered by a small pop-up after a while, in place of the header link.
- The tools are grouped, and the preset actions are behind a **⋯** button.
- The side panel stays empty until an image is open.
- The `Faithful` preset now keeps the original: no clean-up, with Floyd-Steinberg dithering.
- PNG files are indexed: they store the exact palette colours and are much smaller.
- Large images convert much faster with the `Anime` and `Drawing` presets, with the same result.
