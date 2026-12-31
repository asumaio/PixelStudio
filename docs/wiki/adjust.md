# Adjust

[Wiki home](README.md)

The **Adjust** panel changes how the image is read before colours are chosen. It has the groups **Colour**, **Dots** (see [Dots](dots.md)), **Detail** and **Background and border**. Move one control at a time and watch the result: a changed value is highlighted, and **Reset** takes a group back to the style. Double-click a slider to reset just that one.

Controls that would change nothing with the current style and image are hidden. For example, the border slider appears once something is transparent.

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
| Soft skin           | avoids harsh oranges on skin                             |
| Saturation          | 100 is unchanged. Higher is more vivid                   |
| Contrast            | 100 is unchanged                                         |
| Brightness          | 100 is unchanged. Raise it for dark images               |
| Open shadows        | reveals shapes in dark areas without washing out the rest |
| Black & white       | how much colour to remove                                |

| Only black and white | uses just the darkest and lightest colours           |
| Colour matching     | see [Colours](colours.md)                                |

## Background and border

| Control                             | Effect                                                  |
| ----------------------------------- | ------------------------------------------------------- |
| Border                              | border width in pixels                                  |
| Border colour                       | white or black                                          |
| Remove the background automatically | makes the colour found on the edges transparent         |
| Single-colour background            | flattens an uneven background to one colour             |
