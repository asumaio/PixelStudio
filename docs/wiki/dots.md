# Dots

[Wiki home](README.md)

Dots (dithering) alternate two colours to suggest a third one or a smooth gradient. They look good and take longer to paint.

## The whole image

In **Adjust → Dots**, press **In gradients** or **Whole image**, then choose a **Pattern**.

| Pattern                        | Look                                                    |
| ------------------------------ | ------------------------------------------------------- |
| Checker in shadows             | dots only in shadows and missing colours. The best start |
| True colour mix                | every pixel mixes the two colours closest to it. Best for photos |
| Flat bands                     | solid bands, dots only where two bands meet             |
| Diagonal hatching              | slanted strokes                                         |
| Soft (4×4), Very soft (8×8)    | smooth ordered gradients                                |
| Retro (2×2)                    | strong, regular, old console look                       |
| Checker, Lines, Random grain   | simple textures                                         |
| Halftone dots                  | dots that grow, like printed paper                      |
| Multi-colour mix (Yliluoma)    | mixes several of your colours to reach the ones you lack |
| Floyd-Steinberg, Jarvis, Stucki, Burkes, Sierra, Atkinson | closest from far away, very slow to paint by hand |

- **Blue noise** looks like fine, even grain; **Sierra Lite** is the lighter version of Sierra.
- **Where** (Whole image only) can keep the dots to smooth areas, so that edges and textures stay clean.
- **Alternate direction on each row** (diffusion patterns) avoids streaks that lean to one side.
- **Strength** sets how many dots appear. It is hidden when you use an In gradients pattern on an image that is already pixel art.
- **Dot colour** lets the dots use the colour you have selected. With the In gradients patterns it only applies to areas you painted with **Add dots**.

## Only in some areas

Open **Dots in some areas only**. This works with any choice above, None included.

1. Press **Add dots** and paint over the image with the **Brush** size you want. Pink shows the dotted area.
2. Press **Remove dots** to keep an area clean. It shows in blue.
3. **Clear areas** forgets both.

Every stroke can be undone. To give one area its own dots, select it and use the **Dots** group.
