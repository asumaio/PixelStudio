# Changelog

## Unreleased

### Added

- MIT licence.
- Dithering patterns: Sierra, Sierra Lite, blue noise and a 16×16 ordered one.
- **Where** option for dithering: keep the dots to smooth areas, so that edges stay clean.
- `.wplace` template export, placed by a wplace link or by tile and pixel coordinates.
- A small preview while a large image converts.

### Changed

- The `Faithful` preset now keeps the original: no clean-up, with Floyd-Steinberg dithering.
- PNG files are indexed: they store the exact palette colours and are much smaller.
- Large images convert much faster with the `Anime` and `Drawing` presets, with the same result.
