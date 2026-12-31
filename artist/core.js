// Artist engine: turns a picture into wplace pixel art the way a person would draw it,
// instead of only shrinking it. Pure functions, no DOM: used by the page and its web worker.
//
// convertArtist({ data, width, height, scale }, options) -> { indices, width, height }
//   data     RGBA of the picture drawn at width*scale x height*scale
//   indices  palette index of every pixel, -1 = transparent

const WPLACE = (
  '000000 3c3c3c 787878 d2d2d2 ffffff 600018 ed1c24 ff7f27 f6aa09 f9dd3b fffabc 0eb968 13e67b 87ff5e 0c816e 10aea6 13e1be 60f7f2 28509e 4093e4 6b50f6 99b1fb 780c99 aa38b9 e09ff9 cb007a ec1f80 f38da9 684634 95682a f8b277 ' +
  'aaaaaa a50e1e fa8072 e45c1a 9c8431 c5ad31 e8d45f 4a6b3a 5a944a 84c573 0f799f bbfaf2 7dc7ff 4d31b8 4a4284 7a71c4 b5aef1 9b5249 d18078 fab6a4 dba463 7b6352 9c846b d6b594 d18051 ffc5a5 6d643f 948c6b cdc59e 333941 6d758d b3b9d1'
).split(' ')
const FREE_COLORS = 31

const rgbOfHex = (h) => [0, 2, 4].map((i) => Number.parseInt(h.slice(i, i + 2), 16))

const linear = new Float32Array(256)
for (let i = 0; i < 256; i++) {
  const v = i / 255
  linear[i] = v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4
}

function oklab(r, g, b, out, at) {
  const lr = linear[r]
  const lg = linear[g]
  const lb = linear[b]
  const l = Math.cbrt(0.4122214708 * lr + 0.5363325363 * lg + 0.0514459929 * lb)
  const m = Math.cbrt(0.2119034982 * lr + 0.6806995451 * lg + 0.1073969566 * lb)
  const s = Math.cbrt(0.0883024619 * lr + 0.2817188376 * lg + 0.6299787005 * lb)
  out[at] = 0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s
  out[at + 1] = 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s
  out[at + 2] = 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s
}

const dist2 = (a, i, b, j) =>
  (a[i] - b[j]) ** 2 + (a[i + 1] - b[j + 1]) ** 2 + (a[i + 2] - b[j + 2]) ** 2

// Smooths texture and noise but keeps edges (bilateral filter).
function smooth(lab, alpha, w, h, radius, range) {
  if (radius < 1) return lab
  const out = lab.slice()
  const step = Math.max(1, Math.floor(radius / 2))
  const inv = 1 / (2 * range * range)
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 3
      let L = 0
      let a = 0
      let b = 0
      let total = 0
      for (let dy = -radius; dy <= radius; dy += step) {
        const yy = y + dy
        if (yy < 0 || yy >= h) continue
        for (let dx = -radius; dx <= radius; dx += step) {
          const xx = x + dx
          if (xx < 0 || xx >= w || !alpha[yy * w + xx]) continue
          const j = (yy * w + xx) * 3
          const weight = Math.exp(-dist2(lab, i, lab, j) * inv)
          L += lab[j] * weight
          a += lab[j + 1] * weight
          b += lab[j + 2] * weight
          total += weight
        }
      }
      if (total > 0) {
        out[i] = L / total
        out[i + 1] = a / total
        out[i + 2] = b / total
      }
    }
  }
  return out
}

// running maximum / minimum in a square window, used to find thin strokes
function extreme(values, w, h, radius, pick) {
  const tmp = new Float32Array(values.length)
  const out = new Float32Array(values.length)
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      let v = values[y * w + x]
      for (let k = Math.max(0, x - radius); k <= Math.min(w - 1, x + radius); k++)
        v = pick(v, values[y * w + k])
      tmp[y * w + x] = v
    }
  }
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      let v = tmp[y * w + x]
      for (let k = Math.max(0, y - radius); k <= Math.min(h - 1, y + radius); k++)
        v = pick(v, tmp[k * w + x])
      out[y * w + x] = v
    }
  }
  return out
}

// Thin dark strokes of the original (line art, eyelashes, mouths): darker than what surrounds them.
function findStrokes(lab, alpha, w, h, radius, threshold) {
  const L = new Float32Array(w * h)
  for (let i = 0; i < w * h; i++) L[i] = alpha[i] ? lab[i * 3] : 1
  const closed = extreme(extreme(L, w, h, radius, Math.max), w, h, radius, Math.min)
  const mask = new Uint8Array(w * h)
  for (let i = 0; i < w * h; i++)
    mask[i] = alpha[i] && closed[i] - L[i] > threshold && L[i] < 0.62 ? 1 : 0
  return mask
}

// Colour of every result pixel, without blurring the edges: when one of two colours clearly
// owns the cell it wins, otherwise the in-between tone stays (that is the hand anti-aliasing).
function sampleCells(lab, alpha, strokes, width, height, scale, sharpness) {
  const count = width * height
  const color = new Float32Array(count * 3)
  const stroke = new Float32Array(count * 3)
  const coverage = new Float32Array(count)
  const solid = new Uint8Array(count)
  const sw = width * scale
  const cell = []
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const i = y * width + x
      cell.length = 0
      let lines = 0
      let dark = 0
      let light = 0
      for (let dy = 0; dy < scale; dy++) {
        for (let dx = 0; dx < scale; dx++) {
          const p = (y * scale + dy) * sw + x * scale + dx
          if (!alpha[p]) continue
          const q = p * 3
          cell.push(q)
          if (strokes[p]) {
            lines++
            stroke[i * 3] += lab[q]
            stroke[i * 3 + 1] += lab[q + 1]
            stroke[i * 3 + 2] += lab[q + 2]
          }
          if (cell.length === 1 || lab[q] < lab[dark]) dark = q
          if (cell.length === 1 || lab[q] > lab[light]) light = q
        }
      }
      if (cell.length * 2 < scale * scale) continue
      solid[i] = 1
      coverage[i] = lines / cell.length
      for (let c = 0; c < 3; c++) stroke[i * 3 + c] = lines ? stroke[i * 3 + c] / lines : 0

      // two colour groups, starting from the darkest and the lightest
      const centres = [
        lab[dark],
        lab[dark + 1],
        lab[dark + 2],
        lab[light],
        lab[light + 1],
        lab[light + 2],
      ]
      const sums = [0, 0, 0, 0, 0, 0]
      const sizes = [0, 0]
      for (let pass = 0; pass < 3; pass++) {
        sums.fill(0)
        sizes.fill(0)
        for (const q of cell) {
          const k = dist2(lab, q, centres, 0) <= dist2(lab, q, centres, 3) ? 0 : 1
          sizes[k]++
          sums[k * 3] += lab[q]
          sums[k * 3 + 1] += lab[q + 1]
          sums[k * 3 + 2] += lab[q + 2]
        }
        for (let k = 0; k < 2; k++) {
          if (sizes[k]) for (let c = 0; c < 3; c++) centres[k * 3 + c] = sums[k * 3 + c] / sizes[k]
        }
      }
      const major = sizes[0] >= sizes[1] ? 0 : 1
      const share = sizes[major] / cell.length
      // 0 = plain average (share near one half), 1 = only the dominant group
      const take = Math.min(1, Math.max(0, (share - 0.55) / 0.25)) * sharpness
      for (let c = 0; c < 3; c++) {
        const average = (sums[c] + sums[3 + c]) / cell.length
        color[i * 3 + c] = average + (centres[major * 3 + c] - average) * take
      }
    }
  }
  return { color, stroke, coverage, solid }
}

// One pixel wide lines: a cell carries the stroke only when it holds more of it than the
// cells on both sides, and the corners that make a line look doubled are removed.
function drawStrokes(cells, width, height, minimum) {
  const { coverage, solid } = cells
  const line = new Uint8Array(width * height)
  const at = (x, y) => (x < 0 || y < 0 || x >= width || y >= height ? 0 : coverage[y * width + x])
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const v = at(x, y)
      if (v < minimum || !solid[y * width + x]) continue
      const across = v >= at(x - 1, y) && v > at(x + 1, y)
      const down = v >= at(x, y - 1) && v > at(x, y + 1)
      if (across || down || v > 0.45) line[y * width + x] = 1
    }
  }
  const has = (x, y) => x >= 0 && y >= 0 && x < width && y < height && line[y * width + x]
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      if (!has(x, y) || coverage[y * width + x] > 0.55) continue
      for (const [dx, dy] of [
        [1, 1],
        [1, -1],
        [-1, 1],
        [-1, -1],
      ]) {
        const others =
          has(x - dx, y) +
          has(x, y - dy) +
          has(x - dx, y - dy) +
          has(x + dx, y + dy) +
          has(x + dx, y - dy) +
          has(x - dx, y + dy)
        if (has(x + dx, y) && has(x, y + dy) && !has(x + dx, y + dy) && others === 0)
          line[y * width + x] = 0
      }
    }
  }
  // a single stroke pixel with no stroke around is noise, unless it is strong (an eye)
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      if (!has(x, y) || coverage[y * width + x] > 0.4) continue
      let n = 0
      for (let dy = -1; dy <= 1; dy++)
        for (let dx = -1; dx <= 1; dx++) if ((dx || dy) && has(x + dx, y + dy)) n++
      if (!n) line[y * width + x] = 0
    }
  }
  return line
}

// How bad it is to paint `palette[k]` where the picture has the colour at t[i].
function cost(t, i, pal, k) {
  const q = k * 3
  const dL = t[i] - pal[q]
  const da = t[i + 1] - pal[q + 1]
  const db = t[i + 2] - pal[q + 2]
  let score = dL * dL + 1.6 * (da * da + db * db)
  const wanted = Math.hypot(t[i + 1], t[i + 2])
  const paint = Math.hypot(pal[q + 1], pal[q + 2])
  // a grey never turns into a colour, and a visible colour never turns grey
  if (wanted < 0.025 && paint > 0.035) score += (paint - 0.035) * 0.06
  if (wanted > 0.035 && paint < 0.015) score += 0.0015 + (wanted - 0.035) * 0.05
  // a dull colour never turns into a much stronger one (a brown eye painted wine red)
  const jump = paint - wanted * 1.5 - 0.04
  if (jump > 0) score += jump * 0.04
  return Math.sqrt(score)
}

// Picks a limited set of paints, one at a time, the one that helps most first.
function choosePalette(target, solid, weight, pal, allowed, maxColors) {
  const pixels = []
  const stride = Math.max(1, Math.floor(solid.length / 12000))
  for (let i = 0; i < solid.length; i += stride) if (solid[i]) pixels.push(i)
  const costs = allowed.map((k) => Float32Array.from(pixels, (i) => cost(target, i * 3, pal, k)))
  const best = new Float32Array(pixels.length).fill(2)
  const chosen = []
  let first = 0
  while (chosen.length < Math.min(maxColors, allowed.length)) {
    let pick = -1
    let gain = 0
    for (let a = 0; a < allowed.length; a++) {
      if (chosen.includes(allowed[a])) continue
      let g = 0
      for (let n = 0; n < pixels.length; n++) {
        const d = best[n] - costs[a][n]
        // squared, so that a small but very different detail still earns its colour
        if (d > 0) g += (best[n] * best[n] - costs[a][n] * costs[a][n]) * weight[pixels[n]]
      }
      if (g > gain) {
        gain = g
        pick = a
      }
    }
    if (pick < 0) break
    if (chosen.length === 1) first = gain
    if (chosen.length > 6 && gain < first * 0.00012) break
    chosen.push(allowed[pick])
    for (let n = 0; n < pixels.length; n++) best[n] = Math.min(best[n], costs[pick][n])
  }
  return chosen
}

const AROUND = [
  [-1, 0, 1],
  [1, 0, 1],
  [0, -1, 1],
  [0, 1, 1],
  [-1, -1, 0.6],
  [1, -1, 0.6],
  [-1, 1, 0.6],
  [1, 1, 0.6],
]

// Chooses the paint of each pixel looking at its neighbours too: where the picture is flat the
// pixels join into clean clusters, where it has an edge nothing pulls them together.
function paintClusters(target, solid, width, height, pal, paints, strength) {
  const count = width * height
  const indices = new Int16Array(count).fill(-1)
  const candidates = new Array(count)
  for (let i = 0; i < count; i++) {
    if (!solid[i]) continue
    const ranked = paints.map((k) => [cost(target, i * 3, pal, k), k]).sort((a, b) => a[0] - b[0])
    candidates[i] = ranked.slice(0, 4).filter((c) => c[0] <= ranked[0][0] + 0.045)
    indices[i] = ranked[0][1]
  }
  const lambda = 0.0065 * strength
  for (let pass = 0; pass < 4 && lambda > 0; pass++) {
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        const i = y * width + x
        if (!solid[i] || candidates[i].length < 2) continue
        let best = indices[i]
        let bestScore = Infinity
        for (const [data, k] of candidates[i]) {
          let score = data
          for (const [dx, dy, w] of AROUND) {
            const xx = x + dx
            const yy = y + dy
            if (xx < 0 || yy < 0 || xx >= width || yy >= height) continue
            const j = yy * width + xx
            if (!solid[j] || indices[j] === k) continue
            score += lambda * w * Math.exp(-dist2(target, i * 3, target, j * 3) / 0.0036)
          }
          if (score < bestScore) {
            bestScore = score
            best = k
          }
        }
        indices[i] = best
      }
    }
  }
  return indices
}

// The last pass by hand: lone pixels and single teeth on an edge are repainted, but a pixel that
// is very different from everything around it (an eye glint, a star) stays.
function tidy(indices, target, line, width, height, pal, strength) {
  const limit = 0.05 + 0.07 * strength
  for (let pass = 0; pass < 2 && strength > 0; pass++) {
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        const i = y * width + x
        const own = indices[i]
        if (own < 0 || line[i]) continue
        const around = new Map()
        let same = 0
        let sides = 0
        for (const [dx, dy] of AROUND) {
          const xx = x + dx
          const yy = y + dy
          if (xx < 0 || yy < 0 || xx >= width || yy >= height) continue
          const k = indices[yy * width + xx]
          if (k < 0) continue
          if (k === own) {
            same++
            if (!dx || !dy) sides++
          } else if (!dx || !dy) around.set(k, (around.get(k) || 0) + 1)
        }
        let other = -1
        let most = 0
        for (const [k, n] of around) {
          if (n > most) {
            most = n
            other = k
          }
        }
        const lone = same === 0
        const tooth = sides === 0 ? same <= 1 && most >= 3 : same <= 2 && most >= 3
        if (!(lone || tooth) || other < 0) continue
        const extra = cost(target, i * 3, pal, other) - cost(target, i * 3, pal, own)
        if (extra < (lone ? limit : limit * 0.5)) indices[i] = other
      }
    }
  }
}

const DEFAULTS = {
  smooth: 1, // 0..2, removes texture and noise
  lines: 1, // 0..2, how much the thin dark strokes are redrawn
  clusters: 1, // 0..2, how much pixels join into clean patches
  sharpness: 1, // 0..1, crisp edges instead of averaged ones
  maxColors: 32,
  saturation: 1.04,
  contrast: 1.04,
  levels: 0.6, // 0..1, how far the black and white points are stretched
  outline: false, // dark edge around a cut-out picture
  freeOnly: false,
}

export function convertArtist({ data, width, height, scale }, options = {}) {
  const o = { ...DEFAULTS, ...options }
  const sw = width * scale
  const sh = height * scale
  const raw = new Float32Array(sw * sh * 3)
  const alpha = new Uint8Array(sw * sh)
  for (let i = 0; i < sw * sh; i++) {
    alpha[i] = data[i * 4 + 3] >= 128 ? 1 : 0
    oklab(data[i * 4], data[i * 4 + 1], data[i * 4 + 2], raw, i * 3)
  }

  // 1. strokes are read from the untouched picture, before smoothing can weaken them
  const radius = Math.max(1, Math.round(scale * 0.6))
  const strokes =
    o.lines > 0 && scale > 1
      ? findStrokes(raw, alpha, sw, sh, radius, 0.16 - 0.035 * o.lines)
      : new Uint8Array(sw * sh)

  // 2. simplify texture, 3. one colour per pixel
  const soft = smooth(
    raw,
    alpha,
    sw,
    sh,
    o.smooth > 0 ? Math.max(1, Math.round(scale * 0.5 * o.smooth)) : 0,
    0.03 + 0.025 * o.smooth,
  )
  const cells = sampleCells(soft, alpha, strokes, width, height, scale, o.sharpness)
  const { color, stroke, coverage, solid } = cells

  // 4. values first, as painters do: the darkest areas reach for black and the lightest for
  // white (only part of the way), then a little more contrast and colour
  const sorted = []
  for (let i = 0; i < width * height; i++) if (solid[i]) sorted.push(color[i * 3])
  sorted.sort((a, b) => a - b)
  const low = Math.min(0.3, sorted[Math.floor(sorted.length * 0.02)] ?? 0) * o.levels
  const high = (1 - Math.max(0.85, sorted[Math.floor(sorted.length * 0.98)] ?? 1)) * o.levels * 0.5
  for (let i = 0; i < width * height; i++) {
    for (const t of [color, stroke]) {
      // only the two ends move, and hardly at all for strong colours, so a deep blue stays blue
      const grey = Math.max(0, 1 - Math.hypot(t[i * 3 + 1], t[i * 3 + 2]) / 0.1)
      let L = t[i * 3]
      L -= low * grey * Math.max(0, 1 - L / 0.5) ** 0.7
      L += high * grey * Math.max(0, (L - 0.7) / 0.3)
      t[i * 3] = Math.min(1, Math.max(0, (L - 0.6) * o.contrast + 0.6))
      t[i * 3 + 1] *= o.saturation
      t[i * 3 + 2] *= o.saturation
    }
  }

  // 5. strokes go on top, one pixel wide
  const line =
    o.lines > 0 && scale > 1
      ? drawStrokes(cells, width, height, 0.3 - 0.09 * o.lines)
      : new Uint8Array(width * height)
  const target = color.slice()
  for (let i = 0; i < width * height; i++) {
    if (!line[i]) continue
    const mix = Math.min(1, 0.45 + coverage[i])
    for (let c = 0; c < 3; c++) target[i * 3 + c] += (stroke[i * 3 + c] - target[i * 3 + c]) * mix
  }

  // 6. a limited palette, 7. clean clusters, 8. tidy
  const rgb = (o.palette || WPLACE).map(rgbOfHex)
  const pal = new Float32Array(rgb.length * 3)
  rgb.forEach((c, k) => oklab(c[0], c[1], c[2], pal, k * 3))
  const allowed = rgb.map((_, k) => k).filter((k) => !o.freeOnly || k < FREE_COLORS)

  // strokes and places of strong local contrast count more when choosing colours
  const weight = new Float32Array(width * height).fill(1)
  for (let y = 1; y < height - 1; y++) {
    for (let x = 1; x < width - 1; x++) {
      const i = y * width + x
      const d =
        dist2(target, i * 3, target, (i + 1) * 3) + dist2(target, i * 3, target, (i + width) * 3)
      weight[i] = 1 + Math.min(2, Math.sqrt(d) * 8) + (line[i] ? 1 : 0)
    }
  }
  const paints = choosePalette(target, solid, weight, pal, allowed, o.maxColors)
  const indices = paintClusters(target, solid, width, height, pal, paints, o.clusters)
  tidy(indices, target, line, width, height, pal, o.clusters)

  if (o.outline) {
    let dark = paints[0]
    for (const k of allowed) if (pal[k * 3] < pal[dark * 3]) dark = k
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        const i = y * width + x
        if (!solid[i]) continue
        const edge = AROUND.slice(0, 4).some(([dx, dy]) => {
          const xx = x + dx
          const yy = y + dy
          return xx >= 0 && yy >= 0 && xx < width && yy < height && !solid[yy * width + xx]
        })
        if (!edge) continue
        // a darker shade of the pixel's own colour, not plain black
        const t = Float32Array.of(
          color[i * 3] * 0.55,
          color[i * 3 + 1] * 0.8,
          color[i * 3 + 2] * 0.8,
        )
        indices[i] = allowed.reduce(
          (best, k) => (cost(t, 0, pal, k) < cost(t, 0, pal, best) ? k : best),
          dark,
        )
      }
    }
  }
  return { indices, width, height, palette: rgb }
}

// Plain reduction, as "Reduce only" in Pixel Studio does it: average, then the nearest paint.
export function reduceOnly({ data, width, height }, options = {}) {
  const rgb = (options.palette || WPLACE).map(rgbOfHex)
  const allowed = options.freeOnly ? FREE_COLORS : rgb.length
  const indices = new Int16Array(width * height).fill(-1)
  for (let i = 0; i < width * height; i++) {
    const p = i * 4
    if (data[p + 3] < 128) continue
    let best = 0
    let bestD = Infinity
    for (let k = 0; k < allowed; k++) {
      const mean = (data[p] + rgb[k][0]) / 2
      const r = data[p] - rgb[k][0]
      const g = data[p + 1] - rgb[k][1]
      const b = data[p + 2] - rgb[k][2]
      const d = (2 + mean / 256) * r * r + 4 * g * g + (3 - mean / 256) * b * b
      if (d < bestD) {
        bestD = d
        best = k
      }
    }
    indices[i] = best
  }
  return { indices, width, height, palette: rgb }
}

// What a painter cares about: colours to carry and lone pixels to place one by one.
export function describe({ indices, width, height }) {
  const colors = new Set()
  let lone = 0
  let painted = 0
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const i = y * width + x
      const k = indices[i]
      if (k < 0) continue
      painted++
      colors.add(k)
      const twin = AROUND.some(([dx, dy]) => {
        const xx = x + dx
        const yy = y + dy
        return xx >= 0 && yy >= 0 && xx < width && yy < height && indices[yy * width + xx] === k
      })
      if (!twin) lone++
    }
  }
  return { colors: colors.size, lone, painted }
}
