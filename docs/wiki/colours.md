# Colours

[Wiki home](README.md)

## Choose what the converter may use

- **Click** a colour to paint with it.
- **Double click** or **right click** a colour to leave it out of the conversion, or to bring it back.
- On wplace, **Free** keeps only the free colours and **All** enables everything.

Disable the colours you do not own **before** editing by hand: the image is converted again with what is left.

## Colour matching

In **Adjust**, under **Colour**.

| Choice         | It favours                                 |
| -------------- | ------------------------------------------ |
| Balanced       | a mix of light and colour. Keep this first |
| By light       | correct brightness, so shapes read clearly |
| By hue (vivid) | correct colour, even if lighter or darker  |
| Plain OKLab    | the plain nearest colour                   |

It is not offered by every style.

## Closest colour by

**Reduce only** and **Dithered** have their own choice, also under **Colour**: how to measure which of your colours is closest.

| Choice          | What it does                                                              |
| --------------- | ------------------------------------------------------------------------- |
| Most accurate   | shortlists in OKLab and lets CIEDE2000 decide. The default                |
| OKLab           | distance in OKLab                                                         |
| CIEDE2000       | the international colour difference, over every colour                    |
| CIE94, CIELAB   | older and simpler international differences                               |
| Redmean (fast)  | a quick weighting of red, green and blue. What Pixel Studio used before   |
| Weighted RGB    | red, green and blue weighted as brightness                                |
| Plain RGB       | the plain distance between the numbers                                    |

## Your own palettes

wplace is the only palette built in. For bplace, PixelCanvas, PixelPlanet or anything else, press **New**, give the palette a name, paste hex codes (`#000000 #ffffff …`, between 2 and 200) and press **Save palette**. **Edit** changes or deletes it. Palettes are saved in this browser and inside projects.

Projects made with a game that older versions had open with its colours as a palette of your own.

## Colours used

**Colours used** lists each colour with its pixel count. Click one to fade everything else and see where it is. Click again to show all.
