# Fine-tune

[Wiki home](README.md)

The fine-tuning groups (**Colour**, **Detail**, **Background and border**), at the bottom of the Convert tab, change how the image is read before colours are chosen. Each control says what it does. Move one at a time and watch the result: the preset reads **Custom**, the changed control gets a dot, and **Reset** takes the changes back.

Controls that would change nothing with the current method and image are hidden. For example, the border sliders appear once something is transparent.

## Simplify

| Slider              | Raise it when                              | Too much                    |
| ------------------- | ------------------------------------------ | --------------------------- |
| Even out areas      | similar colours make patchy areas          | details merge               |
| Smooth textures     | grain, noise or fabric texture shows       | everything looks soft       |
| Clean stray pixels  | single pixels are scattered around         | small highlights disappear  |
| Clean stroke        | outlines are broken or uneven              | thick, heavy lines          |

## Detail

| Slider            | Effect                                        |
| ----------------- | --------------------------------------------- |
| Fine lines        | finds thin lines and draws them again         |
| Keep details      | sharpens. In zone styles, allows more colours |
| Enhance outlines  | darkens the edges between shapes              |

## Light and colour

| Slider              | Effect                                                   |
| ------------------- | -------------------------------------------------------- |
| Soft colours (skin) | avoids harsh oranges on skin                             |
| Saturation          | 100 is unchanged. Higher is more vivid                   |
| Contrast            | 100 is unchanged                                         |
| Brightness          | 100 is unchanged. Raise it for dark images               |
| Open shadows        | reveals shapes in dark areas without washing out the rest |
| Black and white     | how much colour to remove                                |

## Background and border

| Control                             | Effect                                                  |
| ----------------------------------- | ------------------------------------------------------- |
| Border around (sticker)             | border width in pixels                                  |
| Border colour                       | white or black                                          |
| Remove the background automatically | makes the colour found on the edges transparent         |
| Single-colour background            | flattens an uneven background to one colour             |
| Only black and white                | uses just the darkest and lightest colours              |
