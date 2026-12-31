/** Fixed values of the algorithms, found by trial and error on real images. */

// Fixed values of the conversion engine, found by trial and error on real images.
// They are not user settings (those are in ../settings/data/styles.js).
// After changing one, run `npm run test:output` to see which results it affects.
import tuned from '../settings/tuned.json'

export const TUNING = {
  // colour matching (color.js)
  match: {
    hueWeight: 7,
    visibleChroma: 0.02, // above this a colour is clearly not grey...
    warmVisibleChroma: 0.016, // ...and warm colours are noticed even sooner
    greyChroma: 0.012, // a paint below this looks grey
    greyingFactor: 5,
    paleLightness: 0.6, // lighter than this and barely coloured: an artist takes a grey...
    paleChroma: 0.028, // ...rather than a paint several times more colourful
    paleOvershootWeight: 5,
    dimLightness: 0.16, // darker than this and barely coloured stays neutral
    dimOvershootWeight: 3,
    coldShadowPenalty: 0.006,
    warmToGreenPenalty: 0.006,
    oliveRedLimit: 0.002,
    hueSwapPenalty: 0.012,
    blueRedLimit: 0.008, // a blue with less red than this...
    violetRed: 0.025, // ...must not take a paint with more
    foliageChroma: 0.016,
    foliagePenalty: 0.012,
  },

  // colour choice for photos (color/perceptual.ts, color/denoise-wanted.ts)
  perceptual: {
    lightnessWeight: 1.3, // for the "balanced" matching
    hueWeight: 2.5, // on top of the plain distance, for the "balanced" matching
    lossWeight: 2, // a colour losing chroma
    gainWeight: 0.5, // a calm colour gaining chroma, per step of "soft colours" (plus one)
    visibleChroma: 0.04, // below this a colour is nearly grey and may lose its tint
    vividChroma: 0.12, // above this a colour may come out more colourful...
    vividRange: 0.08, // ...and this far below it, not at all
    tintedChroma: 0.03, // below this a colour is turning into grey...
    neutralRange: 0.02, // ...and this far below, it is grey:
    neutralWeight: 20, // a tinted paint for it (blue-grey, brown) shows at once
    shadowLightness: 0.55, // below this a colour is turning into shadow...
    shadowRange: 0.2, // ...fully this far below
    shadowHue: 1, // how much more a change of hue costs there
    burgundyWeight: 15, // a shadow of brown taking a crimson paint
    grain: 0.025, // colour differences of this size count as grain (OKLab)
  },

  // dark areas (tones.js)
  shadows: {
    deepDetailBase: 28, // grey level a dark area opens up to, enough to leave pure black
    deepDetailStrength: 1,
    deepDetailColorBoost: 15,
    deepDetailContrast: 17,
    deepDetailMaxLift: 14, // grey levels
  },

  // zone painter (painter.js)
  painter: {
    textureThreshold: 0.035, // colour differences below this are texture and get smoothed
    maxZoneColors: 96,
    edgeSharpness: 200, // how little a neighbour counts when it looks different
    hueDriftWeight: 12,
    pairChromaWeight: 0.1, // keeping the colour contrast between neighbouring zones
    pairFamilyWeight: 2, // keeping sibling tones in the same colour family
    mergedZonesWeight: 1, // two different zones ending up with the same paint...
    pixelArtMergedFactor: 20, // ...matters much more in pixel art
    faithfulSlack: 0.001, // how far from the best paint a zone may go to keep contrast
    pixelArtFaithfulSlack: 0.08,
  },

  // artist shading: regular two-colour dot patterns (shading.js)
  shading: {
    patternPenalty: 0.002,
    darkPatternPenalty: 0.025, // dots on dark backgrounds shimmer
    darkGradientFactor: 0.3, // ...less so inside a gradient
    darkColorFactor: 40,
    twoHuePenalty: 12,
    chromaGapPenalty: 8,
    lightnessGapPenalty: 0.12,
    gradientThreshold: 0.002,
    greyOnWarmPenalty: 0.006,
    greyTingePenalty: 0.02,
    flatSurfaceMergeLimit: 0.0006,
    minPatternWidth: 6, // narrower zones stay solid
  },

  // true colour mix (shading/mix.ts)
  mix: {
    maxContrast: 0.055,
    maxGreyContrast: 0.07, // two colours further apart than this never share a pattern
    contrastPenalty: 0.25, // the more they differ, the more the dots show
    patternPenalty: 0.0006, // a solid colour wins when it is about as close
    darkLightness: 0.4, // dots between colours darker than this shimmer...
    darkPatternFactor: 6, // ...so they need to gain this much more
    hueContrast: 3,
    minHueCosine: 0.75, // two tinted colours this far apart in hue never share a pattern
    tintedChroma: 0.015, // above this a colour has a hue to clash with
    dimLightness: 0.56, // below this a colour may be dotted into grey
    greyPartnerChroma: 0.07, // ...above it only a soft colour may
    edge: 0.0016, // a step this big between neighbours is a detail: it stays solid
    texture: 0.045, // pixels that vary more than this, but less than
    strongTexture: 0.07, // ...this, are grain and keep the pixel-by-pixel mix
    greyTexture: 0.012, // greys are far apart: flat bands would erase even a faint grain
    hueDrift: 3, // cost of a paint of another hue (shading/tidy.ts)
    louder: 5, // cost of a paint more colourful than the picture
    fainter: 5, // ...and of a paint much greyer than it
    minGain: 0.0012, // how much better than one colour a checkered area has to look...
    maxRatio: 0.6, // ...and how much of the error it has to remove
    reach: 10, // pixels a checkerboard reaches from the line where two bands meet
    blendFrom: 0.3, // how far towards the other colour a pixel is before it is checkered
    minNeighbour: 150, // smaller bands do not pull a checkerboard around them
    detail: 0.004, // a pixel this much worse in its neighbours' paint is a detail
    smoothing: 0.003, // colour differences averaged away before bands are chosen
    minBand: 24, // smaller patches of one paint join a neighbour
  },

  // "Checkerboard" style (mosaic/paint.ts): checkers more readily than the colour mix
  mosaic: {
    minGain: 0.0006,
    reach: 24,
    blendFrom: 0.2,
  },

  // per-pixel detail pass (detail.js)
  detail: {
    lightnessWeight: 1,
    chromaWeight: 2,
    localContrast: 3,
    edgeSharpening: 3,
    shadowContrastFloor: 0.006,
    contrastDeadZone: 0.006,
    shadowColorBoost: 0.5,
    haloLimit: 0.25,
    darkTextureBoost: 1,
    textureThreshold: 0.03,
    sameColorTolerance: 0.02,
    iterations: 6,
    neighborWeight: 0.009,
    neighborSharpness: 150,
    greyNeighborChroma: 0.03,
    greyNeighborPenalty: 12,
    averageErrorWeight: 1.5,
    sharpen: 0.3,
  },

  // thin light or dark lines redrawn after cleanup (pipeline/thin-lines.ts)
  thinLines: {
    contrast: 11, // grey levels a line stands out from both sides
    minPixels: 10,
    minLength: 9,
    step: 0.04, // lightness between the line and what is around it
    hueGap: 0.035, // how far the paint may be from the line in hue and colourfulness
    tolerance: 0.02, // farthest a paint may be from the line's own colour
  },

  // local contrast of dim textures (image/clarity.ts)
  clarity: {
    radius: 5,
    strength: 1,
    limit: 18, // grey levels
    darkening: 0.3, // how much of the contrast may go to the dark side
  },

  // clean regions for photos (regions/)
  regions: {
    sigmaSpace: 4, // reach, in pixels, of the edge-preserving smoothing
    // colour difference still treated as the same surface, for each "Smooth textures" step
    smoothingReach: [0.02, 0.04, 0.06, 0.1],
    sharpenPerDetail: 0.27, // unsharp mask of the picture whose steps the paints copy
    lightnessWeight: 1.5,
    chromaWeight: 2,
    colourExcess: 3, // a paint more colourful than the picture is a patch waiting to happen
    gradient: 0.1, // weight of matching the steps between neighbouring pixels
    boundary: 0.0005, // price of two paints side by side in an even area...
    boundaryPerEven: 0.00025, // ...plus this for each step of "Even out areas"
    edge: 0.05, // a step this big between neighbours is an edge: the price fades there
    islandLevel: [0, 0, 1, 1, 2], // small patches removed, for each "Clean stray pixels" step
    darkLift: 0.25, // how far dark colours are lifted before their paint is chosen...
    darkBelow: 0.45, // ...when darker than this...
    blackBelow: 0.12, // ...but not true black
  },

  // where an artist spends care (importance/map.ts)
  importance: {
    gradientCap: 0.3,
    textureFloor: 0.02,
    detailScale: 0.09,
    standOutStart: 0.8,
    standOutWeight: 1,
    faceWeight: 1.6,
    colourScale: 0.2,
    colourWeight: 0.6,
  },

  // error-driven redrawing of the important parts (detail/perceptual.ts)
  redraw: {
    threshold: 0.28, // importance a pixel needs to be redrawn, at the usual "Keep details" of 3...
    thresholdStep: 0.05, // ...each step of that slider above or below moves it by this
    sharpen: 0.6,
    sharpenLimit: 0.07,
    blurSigma: 1,
    blurWeight: 1.5,
    drawingBlurWeight: 0.5,
    flatGrouping: 4,
    grouping: 0.001,
    lonePenalty: 0.002,
    edgeGap: 0.004,
    lineGap: 0.006, // a step this big between neighbours is a line or an edge of a drawing
    candidates: 6,
    passes: 4,
  },

  // flags and logos (flat.js)
  flat: {
    speckBoost: 2,
    speckRadius: 1.2,
    speckContrast: 0.03,
    distinctColors: 0.0012, // two touching flag colours must not end up with the same paint
    replacementLimit: 0.06,
    innerLineShare: 0.8,
  },
}

// engine constants the community vote chose over the ones above (see vote/evolve.js)
for (const [key, value] of Object.entries(tuned.tuning)) {
  const [section, name] = key.split('.')
  ;(TUNING as any)[section][name] = value
}
