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

### Removed

- The community vote: the page at `/vote/`, its server API and the weekly workflow.

### Added

- Custom palettes with a name, saved in the browser and inside projects.
- Settings: theme, highlight colour, control size, canvas background, starting width and position of the tools.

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
