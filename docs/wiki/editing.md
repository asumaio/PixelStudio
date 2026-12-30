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

A bar appears with actions that change **only the selection**:

| Action                                             | Effect                                    |
| -------------------------------------------------- | ----------------------------------------- |
| Lighten, Darken, + Colour, − Colour, Contrast, B/W | converts the area again with that change. Press again for more |
| Simplify                                           | fewer, larger patches                     |
| Smooth                                             | removes isolated pixels                   |
| Add dots, Remove dots                              | turns shading on or off there             |
| Apply style…                                       | converts just that area with another style |
| Paint                                              | fills with the current colour             |
| Erase                                              | makes it transparent                      |
| Invert                                             | selects everything else                   |

While something is selected, the drawing tools only paint inside it. The dots brush is not limited by the selection.

**Example:** to change only the background, lasso the character, press **Invert**, then **Darken** or **Apply style…**.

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
