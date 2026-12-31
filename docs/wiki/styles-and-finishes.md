# Styles

[Wiki home](README.md)

The **Style** panel decides **how the image is converted**. Every card previews your own image. **Adjust** then changes the values of the style you picked.

![One character in several styles](../img/styles.png)

## Keep as it is

| Style       | What it does                                                             |
| ----------- | ------------------------------------------------------------------------ |
| Reduce only | only resizes and swaps each pixel for your nearest colour. The starting one |
| Dithered    | your colours, mixed with dots to stay close to the original              |

## Redraw

| Style         | What it does                                        | Use it for                        |
| ------------- | --------------------------------------------------- | --------------------------------- |
| Automatic     | picks a style from the look of the image            | a first try                       |
| Photo         | less grain, details kept, colours mixed in dots     | photographs, paintings            |
| Portrait      | like Photo, softer skin tones                       | faces                             |
| Drawing       | flat areas and clean lines, with dots in gradients  | line art, cartoons                |
| Anime         | flat colour and sharp lines                         | anime characters                  |
| Flag / logo   | exact shapes, solid colour                          | flags, emblems, logos             |
| Checkerboard  | mixes two colours in a checkerboard, darker outlines | anime and cartoons with soft shading |
| Pop poster    | strong colours and outlines                         | bold posters                      |
| Black & white | greys only                                          | manga, pencil drawings            |
| Stencil       | black and white only                                | stencils, silhouettes             |
| Sticker       | no background, with a border                        | a single character or object      |
| Dotted photo  | dots and no cleaning                                | a grainy look                     |
| Retro 8-bit   | coarse dots and saturated colours                   | an old console look               |

### About Checkerboard

The palette has few colours. Checkerboard places two of them in alternating pixels, so from a distance you see a third one, as pixel artists do by hand. Adjusting it only offers the colour controls, the dots and the border. It is weaker on posters and very dark areas.

## Dots

The **Dots** group in **Adjust** decides whether dots are added on top.

| Dots         | Result                                                             |
| ------------ | ------------------------------------------------------------------ |
| None         | no dots. Fastest to paint. It also clears dot areas you painted    |
| In gradients | dots in regular patterns, only where one colour turns into another |
| Whole image  | dots wherever a mix of two colours gets closer to the original     |

**Reduce only** has no dots group, and **Dithered** always has dots. More in [Dots](dots.md).

## Your own styles

When you change a value, the card reads **edited**. **Reset** takes the changes back and **Save as my style** keeps them under a name, in **My styles**. The **⋯** menu there deletes the style in use and exports or imports your styles.
