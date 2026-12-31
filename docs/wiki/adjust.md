# Adjust

[Wiki home](README.md)

The **Adjust** panel changes how the image is read before colours are chosen. It has the groups **Colour**, **Dots** (see [Dots](dots.md)), **Detail**, **Background and border** and **Tone curve**. Move one control at a time and watch the result: a changed value is highlighted, and **Reset** takes a group back to the style. Double-click a slider to reset just that one.

Controls that would change nothing with the current style and image are hidden. For example, the border slider appears once something is transparent.

## Simplify

| Slider              | Raise it when                              | Too much                    |
| ------------------- | ------------------------------------------ | --------------------------- |
| Even out areas      | similar colours make patchy areas          | details merge               |
| Smooth textures     | grain, noise or fabric texture shows       | everything looks soft       |
| Clean stray pixels  | single pixels are scattered around         | small highlights disappear  |
| Clean stroke        | outlines are broken or uneven              | thick, heavy lines          |
| Blur                | noise survives the other controls          | everything looks soft       |

In **Reduce only**, **Clean stray pixels** moves a lone pixel to a neighbour's colour only when that colour is nearly as close to the image, so eyes and thin lines stay. It never touches pixel art at its true size, or pixels that already have one of your colours.

## Detail

| Slider            | Effect                                        |
| ----------------- | --------------------------------------------- |
| Fine lines        | finds thin lines and draws them again         |
| Keep details      | sharpens. In zone styles, allows more colours |
| Enhance outlines  | darkens the edges between shapes              |
| Sharpen           | makes edges crisper before colours are chosen |

## Light and colour

| Slider              | Effect                                                   |
| ------------------- | -------------------------------------------------------- |
| Soft skin           | avoids harsh oranges on skin                             |
| Saturation          | 100 is unchanged. Higher is more vivid                   |
| Contrast            | 100 is unchanged                                         |
| Brightness          | 100 is unchanged. Raise it for dark images               |
| Open shadows        | reveals shapes in dark areas without washing out the rest |
| Black & white       | how much colour to remove                                |
| Hue                 | turns every colour around the colour wheel               |

| Only black and white | uses just the darkest and lightest colours           |
| Colour matching     | see [Colours](colours.md)                                |

## Tone curve

The grey shape is the histogram of the image: how many pixels have each lightness. Drag the three points, or move **Shadows**, **Midtones** and **Highlights**, to lift or deepen those tones. Select an area first to change the curve there only.

## Background and border

| Control                             | Effect                                                  |
| ----------------------------------- | ------------------------------------------------------- |
| Border                              | border width in pixels                                  |
| Border colour                       | white or black                                          |
| Remove the background automatically | makes the colour found on the edges transparent         |
| Single-colour background            | flattens an uneven background to one colour             |
