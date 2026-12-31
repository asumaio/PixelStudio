# Methods, presets and shading

[Wiki home](README.md)

The **Convert** tab goes from the big choice to the small ones: size, method, preset, shading, fine-tuning.

- The **method** decides **how the image is converted**. You change it with the four cards.
- A **preset** is **a set of values** for shading and fine-tuning. It only holds presets of the chosen method.
- **Shading** decides **whether dots are added** on top.

Picking a preset sets all the values below it. If you then change one, the preset reads **Custom**, the changed value gets a dot, and **Reset** takes your changes back.

## Methods and presets

Each method card previews your own image, zoomed on a detail. **Automatic** picks a method and a preset from the look of the image; black and white photos get Portrait, which keeps more of their detail.

| Method       | Preset          | What it does                                               | Use it for                               |
| ------------ | --------------- | ---------------------------------------------------------- | ---------------------------------------- |
| Painted      | Anime           | whole zones in one colour, a little more saturation        | anime characters                         |
| Painted      | Drawing         | like Anime with transition dots and fewer colours                | line art, cartoons                       |
| Painted      | Sticker         | removes the background and adds a border                   | a single character or object             |
| Smooth       | Photo           | smooths texture and mixes colours in dots, true to tone    | photographs, paintings                   |
| Smooth       | Portrait        | like Photo, gentler on skin, a little more contrast        | faces                                    |
| Smooth       | Faithful        | the original, with Floyd-Steinberg dithering and no clean-up | photos and paintings you want true to the source |
| Smooth       | Pop poster      | very saturated, strong outlines, large areas               | bold posters                             |
| Smooth       | Black and white | greys only, with shading                                   | manga, pencil drawings                   |
| Smooth       | 2-tone stencil  | black and white only                                       | stencils, silhouettes                    |
| Smooth       | Dithered photo  | no cleaning, dots over the whole image                     | a grainy look                            |
| Smooth       | Retro 8-bit     | strong regular dots and saturated colours                  | an old console look                      |
| Checkerboard | Checkerboard    | mixes two colours in dot patterns, darker outlines         | anime and cartoons with soft shading     |
| Flat         | Flag / logo     | few flat colours, keeps thin outlines, no filters          | flags, emblems, logos                    |

### About Checkerboard

Game palettes have few colours. Checkerboard places two of them in alternating pixels, so from a distance you see a third one, as pixel artists do by hand. Fine-tuning it only offers the colour adjustments and the border. **Strength**, under Shading, sets how many dots it uses. It is weaker on posters and very dark areas.

## Shading

| Shading   | Result                                                          |
| --------- | --------------------------------------------------------------- |
| None      | no dots. Fastest to paint. It also clears dot areas you painted |
| Transitions | dots in regular patterns, only where one colour turns into another |
| Whole image | dots wherever a mix of two colours gets closer to the original |

Anime starts with no shading. With the Painted method, Transitions leaves light skin tones smooth.

## Your own presets

**⋯ → Save as my preset**, next to the preset list (or **Save as preset**), stores the current values under a name, listed with its method. The same menu deletes the preset in use and exports or imports your presets.
