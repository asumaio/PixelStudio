# Changelog

## Unreleased

### Changed

- Photo and Portrait paint clean regions: even areas with smooth borders, much less speckle.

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
