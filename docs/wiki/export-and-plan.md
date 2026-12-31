# Export

[Wiki home](README.md)

![The Export window](../img/export.png)

## Final check

**Export** first counts lone pixels, those with no neighbour of the same colour. **Clean up lone pixels** fixes them. Some are eye highlights or other details, so look at the result, and undo if needed.

## Files

| Button                            | What you get                                                     |
| --------------------------------- | ---------------------------------------------------------------- |
| Transparent PNG                   | the art. ×1 is for templates and overlays, ×4 and ×8 for sharing |
| Painting guide (grid and numbers) | a large image with coordinates and a colour key                  |
| Colour list (CSV)                 | number, hex code and pixel count of every colour                 |
| Download .wplace (wplace only)    | a template that wplace places on the map                         |

The PNG stores the palette colours themselves (an indexed PNG), so they stay exact and the file is small.

For a `.wplace` template, say where the top-left corner of the art goes: paste a wplace link (the one with `lat` and `lng`), or type the four numbers `tile x, tile y, pixel x, pixel y`.

The guide marks every 10th line. Numbers appear inside pixels only when the art is small enough for them to be readable. Very large art cannot produce a guide: crop it or reduce the width.

## Painting time

At the bottom of the window: how many pixels you have to place and how long it takes. Set the **seconds per pixel** and the number of **people painting**.

## Save your work

- **File → Save project** downloads a project file with the image, the settings, your edits, the dot areas, the palette and the colours you enabled. Open it with **File → Open project**, or drag it onto the page.
- The last work is also saved automatically in this browser. Press **Resume last work** on the start screen. Clearing browser data removes it, so save a project file for anything important.
