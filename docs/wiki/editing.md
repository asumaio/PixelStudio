# Editing

[Wiki home](README.md)

Hand edits stay when you change style or sliders, as long as the size stays the same. Changing the size or the game discards them, so choose those first.

## Select an area

| Tool                 | How                                                          |
| -------------------- | ------------------------------------------------------------ |
| Select (`V`)         | drag a rectangle                                             |
| Lasso (`Q`)          | draw around the shape                                        |
| Wand (`W`)           | click an area of one colour. Turn on **Whole image** to select that colour everywhere |

`Ctrl+A` selects everything, `Ctrl+D` or `Esc` clears the selection.

With any of the three, hold `Shift` to add to the selection or `Ctrl` (`Cmd` on a Mac) to remove from it. The panel keeps its settings for the area while you do.

While something is selected, the **Convert** tab works on that area only: change the method, preset, shading or adjustments and nothing else moves. **Done** (or `Ctrl+D`) goes back to the whole image.

A bar over the image has the direct actions:

| Action       | What it does to the selected pixels                 |
| ------------ | --------------------------------------------------- |
| Smooth       | removes isolated pixels                             |
| Paint, Erase | fills with the current colour, or makes transparent |
| Invert       | selects everything else                             |

While something is selected, the drawing tools only paint inside it. The dots brush is not limited by the selection.

**Example:** to change only the background, lasso the character, press **Invert**, then lower the brightness or pick another preset in the **Convert** tab.

## Draw

| Tool             | Notes                                                              |
| ---------------- | ------------------------------------------------------------------ |
| Pencil (`B`)     | set the thickness, or turn on **Mirror** for symmetric work        |
| Eraser (`E`)     | makes pixels transparent                                           |
| Fill (`G`)       | fills an area. **Whole image** replaces that colour everywhere     |
| Picker (`I`)     | takes a colour from the art, then returns to the pencil            |
| Line, Rect, Ellipse | drag to draw. Rectangles and ellipses can be **Filled**         |

`[` and `]` change the thickness.

## Text

Choose **Text** (`T`), type, and drag it into place. The text can be straight, on top of an arc or below it. Set height, thickness, spacing and arc radius, pick a colour in the palette, then press **Apply text**.

## Crop

Drag over the part to keep with **Crop** (`K`). The image is converted again from that part, so it gets more detail at the same width. **Restore original** brings the whole image back.

## Undo

`Ctrl+Z` undoes, `Ctrl+Y` or `Ctrl+Shift+Z` redoes. It covers drawing, dot areas, selection actions and crops.
