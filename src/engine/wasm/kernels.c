/*
 * The inner loops of the engine, in WebAssembly. Built into kernels.wasm.ts by `npm run build:wasm`.
 *
 * Every function gives bit for bit the same result as the JavaScript it replaced: values are read
 * from and written to 32-bit floats where JavaScript used a Float32Array, all arithmetic is done in
 * doubles and in the same order, and nothing may be compiled with "fast math".
 */
#include <wasm_simd128.h>

typedef unsigned char u8;
typedef short i16;
typedef int i32;
typedef float f32;
typedef double f64;

#define EXPORT(name) __attribute__((export_name(#name))) name
#define ABS(x) __builtin_fabs(x)
#define SQRT(x) __builtin_sqrt(x)

/* ---- memory: blocks are handed out one after the other and all freed together ---- */

extern unsigned char __heap_base;
static unsigned long top;

void EXPORT(reset)(void) { top = (unsigned long)&__heap_base; }

void *EXPORT(alloc)(unsigned long bytes) {
  top = (top + 15) & ~15UL;
  unsigned long start = top;
  top += bytes;
  unsigned long pages = (top + 65535) >> 16;
  unsigned long size = __builtin_wasm_memory_size(0);
  if (pages > size && __builtin_wasm_memory_grow(0, pages - size) == (unsigned long)-1) __builtin_trap();
  return (void *)start;
}

/* ---- the JavaScript number rules that differ from C ---- */

static inline f64 min2(f64 a, f64 b) { return a < b ? a : b; }
static inline f64 max2(f64 a, f64 b) { return a > b ? a : b; }
static inline i32 imin(i32 a, i32 b) { return a < b ? a : b; }
static inline i32 imax(i32 a, i32 b) { return a > b ? a : b; }

/* a store into a Uint8ClampedArray: clamped, halves go to the even number */
static inline u8 clamp8(f64 v) {
  if (!(v > 0)) return 0;
  if (v >= 255) return 255;
  return (u8)(i32)__builtin_rint(v);
}

/* Math.hypot as V8 computes it: scaled by the largest value, with a compensated sum */
static inline f64 hypot2(f64 x, f64 y) {
  f64 ax = ABS(x), ay = ABS(y);
  f64 max = max2(ax, ay);
  if (max == 0) return 0;
  f64 n = ax / max;
  f64 sum = n * n;
  f64 compensation = (sum - 0) - n * n;
  n = ay / max;
  f64 summand = n * n - compensation;
  sum = sum + summand;
  return SQRT(sum) * max;
}

f64 EXPORT(hypot_test)(f64 x, f64 y) { return hypot2(x, y); }

static inline f64 luma_at(const u8 *data, i32 p) {
  return 0.3 * data[p] + 0.59 * data[p + 1] + 0.11 * data[p + 2];
}

/* ---- image filters ---- */

#define SORT(a, b)                       \
  {                                      \
    v128_t low = wasm_u8x16_min(a, b);   \
    b = wasm_u8x16_max(a, b);            \
    a = low;                             \
  }
#define SORT1(a, b)     \
  if (a > b) {          \
    u8 t = a;           \
    a = b;              \
    b = t;              \
  }
#define MEDIAN9(S, p0, p1, p2, p3, p4, p5, p6, p7, p8)                                        \
  S(p1, p2) S(p4, p5) S(p7, p8) S(p0, p1) S(p3, p4) S(p6, p7) S(p1, p2) S(p4, p5) S(p7, p8)   \
      S(p0, p3) S(p5, p8) S(p4, p7) S(p3, p6) S(p1, p4) S(p2, p5) S(p4, p7) S(p4, p2) S(p6, p4) \
          S(p4, p2)

/* 3x3 median of the colour channels; `result` starts as a copy of `data` */
void EXPORT(median)(const u8 *data, u8 *result, i32 width, i32 height) {
  i32 row = width * 4;
  v128_t colour = wasm_i32x4_splat(0x00ffffff);
  for (i32 y = 1; y < height - 1; y++) {
    i32 x = 1;
    for (; x + 4 <= width - 1; x += 4) {
      const u8 *at = data + y * row + x * 4;
      v128_t p0 = wasm_v128_load(at - row - 4), p1 = wasm_v128_load(at - row),
             p2 = wasm_v128_load(at - row + 4), p3 = wasm_v128_load(at - 4), p4 = wasm_v128_load(at),
             p5 = wasm_v128_load(at + 4), p6 = wasm_v128_load(at + row - 4),
             p7 = wasm_v128_load(at + row), p8 = wasm_v128_load(at + row + 4);
      v128_t own = p4;
      MEDIAN9(SORT, p0, p1, p2, p3, p4, p5, p6, p7, p8)
      wasm_v128_store(result + y * row + x * 4, wasm_v128_bitselect(p4, own, colour));
    }
    for (; x < width - 1; x++) {
      const u8 *at = data + y * row + x * 4;
      for (i32 c = 0; c < 3; c++) {
        u8 p0 = at[c - row - 4], p1 = at[c - row], p2 = at[c - row + 4], p3 = at[c - 4], p4 = at[c],
           p5 = at[c + 4], p6 = at[c + row - 4], p7 = at[c + row], p8 = at[c + row + 4];
        MEDIAN9(SORT1, p0, p1, p2, p3, p4, p5, p6, p7, p8)
        result[y * row + x * 4 + c] = p4;
      }
    }
  }
}

/* each pixel takes the average of its calmest quadrant; `result` starts as a copy of `data` */
void EXPORT(kuwahara)(const u8 *data, u8 *result, i32 width, i32 height, i32 radius) {
  f64 *lumas = alloc((unsigned long)width * height * sizeof(f64));
  for (i32 i = 0; i < width * height; i++) lumas[i] = luma_at(data, i * 4);
  for (i32 y = 0; y < height; y++) {
    for (i32 x = 0; x < width; x++) {
      f64 lowest = 1e18;
      f64 red = 0, green = 0, blue = 0;
      for (i32 quadrant = 0; quadrant < 4; quadrant++) {
        i32 dx = quadrant & 1 ? 0 : -radius;
        i32 dy = quadrant & 2 ? 0 : -radius;
        i32 r = 0, g = 0, b = 0, n = 0;
        v128_t sums = wasm_f64x2_splat(0); /* luma and luma squared */
        i32 yEnd = imin(height - 1, y + dy + radius);
        i32 xEnd = imin(width - 1, x + dx + radius);
        for (i32 j = imax(0, y + dy); j <= yEnd; j++) {
          for (i32 i = imax(0, x + dx); i <= xEnd; i++) {
            i32 at = j * width + i;
            f64 l = lumas[at];
            r += data[at * 4];
            g += data[at * 4 + 1];
            b += data[at * 4 + 2];
            sums = wasm_f64x2_add(sums, wasm_f64x2_make(l, l * l));
            n++;
          }
        }
        if (!n) continue;
        f64 mean = wasm_f64x2_extract_lane(sums, 0) / n;
        f64 variance = wasm_f64x2_extract_lane(sums, 1) / n - mean * mean;
        if (variance < lowest) {
          lowest = variance;
          red = (f64)r / n;
          green = (f64)g / n;
          blue = (f64)b / n;
        }
      }
      i32 p = (y * width + x) * 4;
      result[p] = clamp8(red);
      result[p + 1] = clamp8(green);
      result[p + 2] = clamp8(blue);
    }
  }
}

/* the dominant colour of each block of `scale` x `scale` pixels; `result` starts as zeros */
void EXPORT(downscale)(const u8 *data, u8 *result, i32 width, i32 height, i32 scale) {
  i32 sourceWidth = width * scale;
  u8 *block = alloc(scale * scale * 3);
  for (i32 y = 0; y < height; y++) {
    for (i32 x = 0; x < width; x++) {
      i32 length = 0;
      for (i32 j = 0; j < scale; j++) {
        const u8 *at = data + ((y * scale + j) * sourceWidth + x * scale) * 4;
        for (i32 i = 0; i < scale; i++, at += 4) {
          if (at[3] < 128) continue;
          block[length] = at[0];
          block[length + 1] = at[1];
          block[length + 2] = at[2];
          length += 3;
        }
      }
      if (length / 3.0 < (scale * scale) / 2.0) continue;

      i32 darkest = 0, lightest = 0;
      f64 darkestLuma = length ? luma_at(block, 0) : 0, lightestLuma = darkestLuma;
      for (i32 p = 0; p < length; p += 3) {
        f64 l = luma_at(block, p);
        if (l < darkestLuma) darkest = p, darkestLuma = l;
        if (l > lightestLuma) lightest = p, lightestLuma = l;
      }
      f64 aR = block[darkest], aG = block[darkest + 1], aB = block[darkest + 2];
      f64 bR = block[lightest], bG = block[lightest + 1], bB = block[lightest + 2];
      i32 countA = 0, countB = 0;
      for (i32 pass = 0; pass < 3; pass++) {
        i32 sumAR = 0, sumAG = 0, sumAB = 0, sumBR = 0, sumBG = 0, sumBB = 0;
        countA = countB = 0;
        for (i32 p = 0; p < length; p += 3) {
          i32 r = block[p], g = block[p + 1], b = block[p + 2];
          f64 toA = (r - aR) * (r - aR) + (g - aG) * (g - aG) + (b - aB) * (b - aB);
          f64 toB = (r - bR) * (r - bR) + (g - bG) * (g - bG) + (b - bB) * (b - bB);
          if (toA <= toB) {
            countA++;
            sumAR += r, sumAG += g, sumAB += b;
          } else {
            countB++;
            sumBR += r, sumBG += g, sumBB += b;
          }
        }
        if (countA) aR = (f64)sumAR / countA, aG = (f64)sumAG / countA, aB = (f64)sumAB / countA;
        if (countB) bR = (f64)sumBR / countB, bG = (f64)sumBG / countB, bB = (f64)sumBB / countB;
      }
      u8 *o = result + (y * width + x) * 4;
      i32 useA = countA >= countB;
      o[0] = clamp8(useA ? aR : bR);
      o[1] = clamp8(useA ? aG : bG);
      o[2] = clamp8(useA ? aB : bB);
      o[3] = 255;
    }
  }
}

/* halo-free sharpening; `result` starts as a copy of `data` */
void EXPORT(sharpen)(const u8 *data, u8 *result, i32 width, i32 height, f64 strength) {
  i32 count = width * height;
  f32 *luma = alloc((unsigned long)count * 4);
  f32 *blurred = alloc((unsigned long)count * 4);
  f64 *sums = alloc((unsigned long)width * 8);
  i32 *counts = alloc((unsigned long)width * 4);
  i32 radius = 2;
  for (i32 i = 0; i < count; i++) luma[i] = (f32)luma_at(data, i * 4);

  /* the lumas have 24 bits each, so their sums are exact in a double whatever the order:
     the 5x5 average can be kept up to date column by column */
  for (i32 x = 0; x < width; x++) sums[x] = 0, counts[x] = 0;
  for (i32 y = -radius; y < height; y++) {
    i32 enter = y + radius, leave = y - radius - 1;
    if (enter < height) {
      for (i32 x = 0, i = enter * width; x < width; x++, i++)
        if (data[i * 4 + 3] >= 128) sums[x] += luma[i], counts[x]++;
    }
    if (y < 0) continue;
    if (leave >= 0) {
      for (i32 x = 0, i = leave * width; x < width; x++, i++)
        if (data[i * 4 + 3] >= 128) sums[x] -= luma[i], counts[x]--;
    }
    f64 sum = 0;
    i32 n = 0;
    for (i32 x = 0; x < imin(radius, width); x++) sum += sums[x], n += counts[x];
    for (i32 x = 0; x < width; x++) {
      if (x + radius < width) sum += sums[x + radius], n += counts[x + radius];
      if (x - radius - 1 >= 0) sum -= sums[x - radius - 1], n -= counts[x - radius - 1];
      blurred[y * width + x] = (f32)(n ? sum / n : 0);
    }
  }

  for (i32 y = 0; y < height; y++) {
    for (i32 x = 0; x < width; x++) {
      i32 i = y * width + x;
      f64 darkest = 255, lightest = 0;
      for (i32 j = imax(0, y - 1); j <= imin(height - 1, y + 1); j++) {
        for (i32 q = imax(0, x - 1); q <= imin(width - 1, x + 1); q++) {
          f64 value = luma[j * width + q];
          if (data[(j * width + q) * 4 + 3] >= 128) {
            if (value < darkest) darkest = value;
            if (value > lightest) lightest = value;
          }
        }
      }
      f64 own = luma[i];
      f64 boosted = own + (own - (f64)blurred[i]) * strength;
      f64 change = max2(darkest - 18, min2(lightest + 4, boosted)) - own;
      for (i32 c = 0; c < 3; c++) result[i * 4 + c] = clamp8(data[i * 4 + c] + change);
    }
  }
}

/* box blur of one channel: one horizontal and one vertical pass, from `values` into `result` */
static void blur_pass(const f32 *current, f32 *blurred, i32 step, i32 length, i32 lineStep,
                      i32 lines, i32 radius) {
  for (i32 line = 0; line < lines; line++) {
#define AT(q) (line * lineStep + imax(0, imin(length - 1, q)) * step)
    f64 sum = 0;
    for (i32 q = -radius; q <= radius; q++) sum += current[AT(q)];
    for (i32 q = 0; q < length; q++) {
      blurred[AT(q)] = (f32)(sum / (2 * radius + 1));
      sum += (f64)current[AT(q + radius + 1)] - (f64)current[AT(q - radius)];
    }
#undef AT
  }
}

void EXPORT(box_blur)(const f32 *values, f32 *result, i32 width, i32 height, i32 radius) {
  f32 *across = alloc((unsigned long)width * height * 4);
  blur_pass(values, across, 1, width, width, height, radius);
  blur_pass(across, result, width, height, 1, width, radius);
}

/* ---- smoothing of lab colours ---- */

/* smooths fine texture without crossing edges; `result` starts as a copy of `source` */
void EXPORT(smooth_texture)(const f32 *source, f32 *result, const u8 *opaque, i32 width,
                            i32 height, f64 threshold) {
  i32 count = width * height;
  /* [1, L] [a, b] of every pixel, converted to double once */
  f64 *wide = alloc((unsigned long)count * 32);
  for (i32 i = 0; i < count; i++) {
    wide[i * 4] = 1;
    wide[i * 4 + 1] = source[i * 3];
    wide[i * 4 + 2] = source[i * 3 + 1];
    wide[i * 4 + 3] = source[i * 3 + 2];
  }
  i32 radius = 2;
  for (i32 y = 0; y < height; y++) {
    i32 top = imax(0, y - radius), bottom = imin(height - 1, y + radius);
    for (i32 x = 0; x < width; x++) {
      i32 i = y * width + x;
      if (!opaque[i]) continue;
      i32 left = imax(0, x - radius), right = imin(width - 1, x + radius);
      f64 ownL = wide[i * 4 + 1], ownA = wide[i * 4 + 2], ownB = wide[i * 4 + 3];
      v128_t first = wasm_f64x2_splat(0);  /* total, l */
      v128_t second = wasm_f64x2_splat(0); /* a, b */
      for (i32 j = top; j <= bottom; j++) {
        i32 end = j * width + right;
        for (i32 p = j * width + left; p <= end; p++) {
          if (!opaque[p]) continue;
          f64 dl = ownL - wide[p * 4 + 1], da = ownA - wide[p * 4 + 2], db = ownB - wide[p * 4 + 3];
          f64 gap = dl * dl + da * da + db * db;
          f64 ratio = gap / threshold;
          v128_t weight = wasm_f64x2_splat(1 / (1 + ratio * ratio));
          first = wasm_f64x2_add(first, wasm_f64x2_mul(weight, wasm_v128_load(wide + p * 4)));
          second = wasm_f64x2_add(second, wasm_f64x2_mul(weight, wasm_v128_load(wide + p * 4 + 2)));
        }
      }
      f64 total = wasm_f64x2_extract_lane(first, 0);
      result[i * 3] = (f32)(wasm_f64x2_extract_lane(first, 1) / total);
      result[i * 3 + 1] = (f32)(wasm_f64x2_extract_lane(second, 0) / total);
      result[i * 3 + 2] = (f32)(wasm_f64x2_extract_lane(second, 1) / total);
    }
  }
}

/* smooths gradients along rows and columns without crossing edges; returns the array with the result */
f32 *EXPORT(smooth_gradients)(f32 *pixels, const i16 *indices, i32 width, i32 height) {
  f64 tolerance = 0.006;
  i32 radius = 3;
  unsigned long bytes = (unsigned long)width * height * 12;
  f32 *result = alloc(bytes);
  for (i32 pass = 0; pass < 4; pass++) {
    __builtin_memset(result, 0, bytes);
    i32 vertical = pass % 2;
    i32 step = vertical ? width : 1;
    for (i32 y = 0; y < height; y++) {
      for (i32 x = 0; x < width; x++) {
        i32 i = y * width + x;
        i32 p = i * 3;
        if (indices[i] < 0) continue;
        f64 l = pixels[p], a = pixels[p + 1], b = pixels[p + 2];
        i32 position = vertical ? y : x;
        i32 end = vertical ? height : width;
        f64 total = 0, sumL = 0, sumA = 0, sumB = 0;
        for (i32 r = -radius; r <= radius; r++) {
          if (position + r < 0 || position + r >= end || indices[i + r * step] < 0) continue;
          i32 q = (i + r * step) * 3;
          f64 ql = pixels[q], qa = pixels[q + 1], qb = pixels[q + 2];
          f64 difference = (ql - l) * (ql - l) + (qa - a) * (qa - a) + (qb - b) * (qb - b);
          f64 weight = 1 - difference / tolerance;
          if (weight > 0) {
            total += weight;
            sumL += weight * ql;
            sumA += weight * qa;
            sumB += weight * qb;
          }
        }
        result[p] = (f32)(sumL / total);
        result[p + 1] = (f32)(sumA / total);
        result[p + 2] = (f32)(sumB / total);
      }
    }
    f32 *swap = pixels;
    pixels = result;
    result = swap;
  }
  return pixels;
}

/* ---- scoring paints (see color/matcher.ts for the meaning of each rule) ---- */

typedef struct {
  f64 lightnessWeight, chromaWeight, softColors;
  f64 hueWeight, visibleChroma, warmVisibleChroma, greyChroma, greyingFactor, coldShadowPenalty,
      warmToGreenPenalty, oliveRedLimit, hueSwapPenalty, foliageChroma, foliagePenalty;
} Match;

static inline f64 match(const Match *t, const f64 *wanted, f64 wantedChroma, const f64 *paint,
                        f64 paintChroma) {
  f64 d1 = wanted[1] - paint[1], d2 = wanted[2] - paint[2], d0 = wanted[0] - paint[0];
  f64 abDistance = d1 * d1 + d2 * d2;
  f64 dc = wantedChroma - paintChroma;
  f64 hueDistance = max2(0, abDistance - dc * dc);
  f64 score = t->lightnessWeight * (d0 * d0) + t->chromaWeight * abDistance +
              t->hueWeight * hueDistance;

  i32 warm = wanted[1] > 0.004 && wanted[2] > 0.004;
  f64 visible = warm ? t->warmVisibleChroma : t->visibleChroma;
  if (wantedChroma > visible && paintChroma < t->greyChroma)
    score += (0.0015 + 0.12 * min2(wantedChroma - visible, 0.05)) * t->greyingFactor;
  if (wanted[0] < 0.45 && wantedChroma < 0.025 && wanted[1] > 0.002 && paint[2] < -0.012)
    score += t->coldShadowPenalty;
  if (wanted[1] > 0.002 && wanted[2] > 0.02 && paint[1] < -0.008) score += t->warmToGreenPenalty;
  if (wanted[2] > 0.008 && wanted[1] < t->oliveRedLimit && paint[1] > 0.004 &&
      paint[1] > paint[2] * 0.4)
    score += t->hueSwapPenalty;
  if (wanted[1] > 0.004 && wanted[2] > wanted[1] * 0.6 && paint[1] > 0.02 &&
      paint[2] < paint[1] * 0.5)
    score += t->hueSwapPenalty;
  if (wanted[1] < -0.006 && wanted[2] > 0.004 &&
      (paint[2] < -0.002 || (wantedChroma > t->foliageChroma && paintChroma < 0.012 &&
                             paint[0] > 0.12 && paint[0] < 0.45)))
    score += t->foliagePenalty;

  if (wantedChroma > paintChroma) {
    f64 d = wantedChroma - paintChroma;
    score += 1.5 * (d * d);
  } else if (wantedChroma < 0.012) {
    score += 5 * paintChroma * paintChroma;
  } else if (wantedChroma < 0.11 && wanted[1] > 0 && wanted[2] > 0) {
    f64 d = paintChroma - wantedChroma;
    score += t->softColors * (d * d);
  }
  return score;
}

/* scores of `paints` for each of `colours` wanted colours, stored as 32-bit floats */
void EXPORT(match_table)(const Match *t, const f64 *wanted, i32 colours, const f64 *lab,
                         const f64 *paintChroma, i32 paints, f32 *scores) {
  for (i32 c = 0; c < colours; c++, wanted += 3) {
    f64 wantedChroma = hypot2(wanted[1], wanted[2]);
    for (i32 k = 0; k < paints; k++)
      *scores++ = (f32)match(t, wanted, wantedChroma, lab + k * 3, paintChroma[k]);
  }
}

/* ---- the per-pixel detail pass (see detail/) ---- */

/* for every free pixel: an entry with the scores of all paints and the 9 best ones. Pixels of
   nearly the same colour share the entry. Sets `current` to the best paint. */
void EXPORT(rank_candidates)(const Match *t, i16 *current, const u8 *freePixels, const f32 *wanted,
                             i32 count, const f64 *lab, const f64 *paintChroma, i32 paints,
                             i32 *entryOf, f64 *scores, i32 *best) {
  i32 bits = 4;
  while ((1 << bits) < count * 2) bits++;
  i32 size = 1 << bits;
  i32 *keys = alloc((unsigned long)size * 4);
  i32 *entries = alloc((unsigned long)size * 4);
  __builtin_memset(entries, -1, (unsigned long)size * 4);
  i32 found = 0;
  i32 keep = imin(9, paints);
  for (i32 i = 0; i < count; i++) {
    if (!freePixels[i]) continue;
    f64 colour[3] = {wanted[i * 3], wanted[i * 3 + 1], wanted[i * 3 + 2]};
    i32 key = (i32)__builtin_floor(colour[0] * 160 + 0.5) * 65536 +
              (i32)__builtin_floor((colour[1] + 0.5) * 200 + 0.5) * 256 +
              (i32)__builtin_floor((colour[2] + 0.5) * 200 + 0.5);
    unsigned int slot = ((unsigned int)key * 2654435761u) >> (32 - bits);
    while (entries[slot] >= 0 && keys[slot] != key) slot = (slot + 1) & (size - 1);
    if (entries[slot] < 0) {
      f64 wantedChroma = hypot2(colour[1], colour[2]);
      f64 *own = scores + (unsigned long)found * paints;
      i32 *list = best + found * 9;
      i32 length = 0;
      for (i32 k = 0; k < paints; k++) {
        f64 score = match(t, colour, wantedChroma, lab + k * 3, paintChroma[k]);
        own[k] = score;
        /* lowest first, equal scores in palette order */
        i32 at = length;
        while (at && own[list[at - 1]] > score) at--;
        if (at >= keep) continue;
        if (length < keep) length++;
        for (i32 n = length - 1; n > at; n--) list[n] = list[n - 1];
        list[at] = k;
      }
      keys[slot] = key;
      entries[slot] = found++;
    }
    entryOf[i] = entries[slot];
    current[i] = (i16)best[entries[slot] * 9];
  }
}

void EXPORT(measure_texture)(const f32 *wanted, const u8 *active, f32 *texture, i32 width,
                             i32 height) {
  for (i32 y = 0; y < height; y++) {
    for (i32 x = 0; x < width; x++) {
      i32 i = y * width + x;
      if (!active[i]) continue;
      i32 n = 0;
      f64 s0 = 0, s1 = 0, s2 = 0, squares = 0;
      for (i32 j = imax(0, y - 2); j <= imin(height - 1, y + 2); j++) {
        for (i32 q = imax(0, x - 2); q <= imin(width - 1, x + 2); q++) {
          i32 p = j * width + q;
          if (!active[p]) continue;
          n++;
          f64 v0 = wanted[p * 3], v1 = wanted[p * 3 + 1], v2 = wanted[p * 3 + 2];
          s0 += v0;
          squares += v0 * v0 * 1;
          s1 += v1;
          squares += v1 * v1 * 3;
          s2 += v2;
          squares += v2 * v2 * 3;
        }
      }
      f64 meanSquared = (s0 * s0 + 3 * s1 * s1 + 3 * s2 * s2) / ((f64)n * n);
      texture[i] = (f32)SQRT(max2(0, squares / n - meanSquared));
    }
  }
}

/* `smooth` holds the lab colours of the unsharpened image */
void EXPORT(boost_shadow_contrast)(f32 *wanted, f32 *smooth, const u8 *active, i32 width,
                                   i32 height, f64 edgeSharpening, f64 floor, f64 deadZone,
                                   f64 localContrast, f64 colorBoostStrength) {
  i32 count = width * height;
  f32 *unsharpened = alloc((unsigned long)count * 12);
  __builtin_memcpy(unsharpened, smooth, (unsigned long)count * 12);
  for (i32 i = 0; i < count; i++) {
    if (!active[i]) continue;
    i32 x = i % width, y = i / width;
    f64 low = 9, high = -9;
    for (i32 dy = -1; dy <= 1; dy++) {
      for (i32 dx = -1; dx <= 1; dx++) {
        i32 nx = x + dx, ny = y + dy;
        if (nx < 0 || ny < 0 || nx >= width || ny >= height || !active[ny * width + nx]) continue;
        f64 v = unsharpened[(ny * width + nx) * 3];
        if (v < low) low = v;
        if (v > high) high = v;
      }
    }
    f64 base = unsharpened[i * 3];
    f64 boosted = base + ((f64)wanted[i * 3] - base) * edgeSharpening;
    smooth[i * 3] = (f32)max2(low, min2(high, boosted));
  }

  for (i32 i = 0; i < count; i++) {
    if (!active[i]) continue;
    i32 p = i * 3;
    f64 own = smooth[p];
    f64 colorfulness = hypot2(smooth[p + 1], smooth[p + 2]);
    f64 darkness = max2(0, min2(1, (0.42 - own) / 0.14)) *
                   max2(0, min2(1, (colorfulness - floor) / 0.01));
    if (darkness == 0) continue;
    i32 x = i % width, y = i / width;
    i32 total = 0;
    f64 difference = 0;
    for (i32 dy = -4; dy <= 4; dy++) {
      for (i32 dx = -4; dx <= 4; dx++) {
        i32 weight = 17 - dy * dy - dx * dx;
        i32 nx = x + dx, ny = y + dy;
        if (weight <= 0 || nx < 0 || ny < 0 || nx >= width || ny >= height) continue;
        i32 u = ny * width + nx;
        if (active[u]) {
          total += weight;
          difference += weight * max2(-0.05, min2(0.05, (f64)smooth[u * 3] - own));
        }
      }
    }
    f64 ignored = difference > 0 ? deadZone * 1.8 : deadZone;
    f64 sign = difference > 0 ? 1 : difference < 0 ? -1 : difference;
    f64 change = max2(-0.16, min2(0.2, -sign * max2(0, ABS(difference / total) - ignored) *
                                           localContrast * darkness));
    wanted[p] = (f32)(own + change);
    i32 greenish = smooth[p + 1] < 0.004 && smooth[p + 2] > 0.003;
    f64 colorBoost = 1 + colorBoostStrength * darkness * (greenish ? 1 : 0);
    wanted[p + 1] = (f32)((f64)wanted[p + 1] * colorBoost);
    wanted[p + 2] = (f32)((f64)wanted[p + 2] * colorBoost);
  }
}

/* `cap` starts filled with 9 */
void EXPORT(limit_halos)(const f32 *wanted, const u8 *active, f32 *cap, i32 width, i32 height) {
  i32 count = width * height;
  f64 *chromas = alloc((unsigned long)count * 8);
  for (i32 i = 0; i < count; i++)
    chromas[i] = active[i] ? hypot2(wanted[i * 3 + 1], wanted[i * 3 + 2]) : 0;
  for (i32 y = 0; y < height; y++) {
    for (i32 x = 0; x < width; x++) {
      i32 i = y * width + x;
      if (!active[i]) continue;
      f64 low = 9, high = -9, maxChroma = 0;
      for (i32 j = imax(0, y - 2); j <= imin(height - 1, y + 2); j++) {
        for (i32 q = imax(0, x - 2); q <= imin(width - 1, x + 2); q++) {
          i32 p = j * width + q;
          if (!active[p]) continue;
          f64 l = wanted[p * 3];
          if (l < low) low = l;
          if (l > high) high = l;
          if (chromas[p] > maxChroma) maxChroma = chromas[p];
        }
      }
      if (high - low > 0.13 && (f64)wanted[i * 3] < high - 0.04)
        cap[i] = (f32)(maxChroma * 1.3 + 0.012);
    }
  }
}

static inline void spread_error(f32 *blurred, i32 width, i32 height, i32 i, f64 a, f64 b, f64 c) {
  static const f64 bell[5] = {1.0 / 16, 4.0 / 16, 6.0 / 16, 4.0 / 16, 1.0 / 16};
  i32 x = i % width, y = i / width;
  for (i32 dy = -2; dy <= 2; dy++) {
    i32 ny = y + dy;
    if (ny < 0 || ny >= height) continue;
    for (i32 dx = -2; dx <= 2; dx++) {
      i32 nx = x + dx;
      if (nx < 0 || nx >= width) continue;
      f64 weight = bell[dx + 2] * bell[dy + 2];
      f32 *p = blurred + (ny * width + nx) * 3;
      p[0] = (f32)((f64)p[0] + weight * a);
      p[1] = (f32)((f64)p[1] + weight * b);
      p[2] = (f32)((f64)p[2] + weight * c);
    }
  }
}

typedef struct {
  f64 lightScale, colorScale, neighborWeight, neighborSharpness, greyNeighborChroma,
      greyNeighborPenalty, haloLimit, averageErrorWeight;
  i32 iterations;
} Detail;

/* moves one pixel at a time to the colour with the lowest total cost (see detail/optimise.ts) */
void EXPORT(optimise)(const Detail *t, i16 *current, const u8 *freePixels, const u8 *active,
                      const i32 *entryOf, const f64 *scores, const i32 *bestPaints,
                      const f32 *wanted, const f32 *chromaCap, const f64 *scaled,
                      const f64 *paintChroma, const f64 *lightStep, const f64 *hueStep, i32 size,
                      i32 width, i32 height) {
  i32 count = width * height;
  f32 *blurred = alloc((unsigned long)count * 12);
  __builtin_memset(blurred, 0, (unsigned long)count * 12);
  for (i32 i = 0; i < count; i++) {
    if (!active[i]) continue;
    const f64 *paint = scaled + current[i] * 3;
    f32 e0 = (f32)(paint[0] - wanted[i * 3] * t->lightScale);
    f32 e1 = (f32)(paint[1] - wanted[i * 3 + 1] * t->colorScale);
    f32 e2 = (f32)(paint[2] - wanted[i * 3 + 2] * t->colorScale);
    spread_error(blurred, width, height, i, e0, e1, e2);
  }

  static const i32 stepX[8] = {1, -1, 0, 0, 1, -1, 1, -1};
  static const i32 stepY[8] = {0, 0, 1, -1, 1, 1, -1, -1};
  static const f64 closeness[8] = {1, 1, 1, 1, 0.5, 0.5, 0.5, 0.5};
  f64 centerWeight = 36.0 / 256;
  i32 keep = imin(9, size);
  for (i32 pass = 0; pass < t->iterations; pass++) {
    i32 moved = 0;
    for (i32 i = 0; i < count; i++) {
      if (!freePixels[i]) continue;
      i32 x = i % width, y = i / width;
      i32 own = current[i];
      const f64 *ownScores = scores + (unsigned long)entryOf[i] * size;
      const i32 *list = bestPaints + entryOf[i] * 9;
      const f64 *now = scaled + own * 3;
      f64 e0 = blurred[i * 3], e1 = blurred[i * 3 + 1], e2 = blurred[i * 3 + 2];
      i32 colors[8];
      f64 weights[8];
      i32 found = 0;
      f64 w0 = wanted[i * 3], w1 = wanted[i * 3 + 1], w2 = wanted[i * 3 + 2];
      for (i32 n = 0; n < 8; n++) {
        i32 nx = x + stepX[n], ny = y + stepY[n];
        if (nx < 0 || ny < 0 || nx >= width || ny >= height) continue;
        i32 p = ny * width + nx;
        if (!active[p]) continue;
        f64 d0 = w0 - wanted[p * 3], d1 = w1 - wanted[p * 3 + 1], d2 = w2 - wanted[p * 3 + 2];
        f64 difference = d0 * d0 + 3 * (d1 * d1 + d2 * d2);
        colors[found] = current[p];
        weights[found++] =
            (closeness[n] * t->neighborWeight) / (1 + difference * t->neighborSharpness);
      }
      f64 colorfulness = hypot2(w1, w2);
      f64 huePenalty = t->greyNeighborPenalty *
                       max2(0, min2(1, (t->greyNeighborChroma - colorfulness) / 0.01));
      f64 cap = chromaCap[i];

#define COST(k, total)                                                                        \
  {                                                                                           \
    f64 a = scaled[(k) * 3] - now[0];                                                         \
    f64 b = scaled[(k) * 3 + 1] - now[1];                                                     \
    f64 c = scaled[(k) * 3 + 2] - now[2];                                                     \
    total = ownScores[k] +                                                                    \
            (paintChroma[k] > cap ? t->haloLimit * (paintChroma[k] - cap) : 0) +              \
            t->averageErrorWeight *                                                           \
                (2 * (a * e0 + b * e1 + c * e2) + (a * a + b * b + c * c) * centerWeight);    \
    for (i32 n = 0; n < found; n++) {                                                         \
      i32 other = colors[n];                                                                  \
      if (other != (k)) {                                                                     \
        i32 pair = (k) * size + other;                                                        \
        total += weights[n] * (lightStep[pair] + huePenalty * hueStep[pair]);                 \
      }                                                                                       \
    }                                                                                         \
  }
#define CONSIDER(paint)              \
  {                                  \
    i32 k = (paint); /* taken before COST, which counts with n too */ \
    f64 value;                       \
    COST(k, value)                   \
    if (value < bestCost - 1e-7) {   \
      bestCost = value;              \
      best = (k);                    \
    }                                \
  }
      i32 best = own;
      f64 bestCost;
      COST(own, bestCost)
      for (i32 n = 0; n < keep; n++)
        if (list[n] != own) CONSIDER(list[n])
      for (i32 n = 0; n < 4 && n < found; n++)
        if (colors[n] != own && colors[n] != best) CONSIDER(colors[n])
#undef COST
#undef CONSIDER
      if (best == own) continue;
      moved++;
      current[i] = (i16)best;
      spread_error(blurred, width, height, i, scaled[best * 3] - now[0],
                   scaled[best * 3 + 1] - now[1], scaled[best * 3 + 2] - now[2]);
    }
    if (moved < count * 0.001) break;
  }
}

/* ---- areas and zones ---- */

static i32 find_root(i32 *parent, i32 i) {
  while (parent[i] != i) i = parent[i] = parent[parent[i]];
  return i;
}

/* merges similar neighbouring pixels (see image/regions.ts); `result` starts as a copy of `data` */
void EXPORT(merge_regions)(const u8 *data, u8 *result, i32 width, i32 height, i32 level) {
  i32 count = width * height;
  i32 *parent = alloc((unsigned long)count * 4);
  i32 *size = alloc((unsigned long)count * 4);
  f64 *sum = alloc((unsigned long)count * 24);
  for (i32 i = 0; i < count; i++) {
    parent[i] = i;
    size[i] = 1;
    sum[i * 3] = data[i * 4];
    sum[i * 3 + 1] = data[i * 4 + 1];
    sum[i * 3 + 2] = data[i * 4 + 2];
  }

  /* neighbouring pairs, sorted by how different they are: counted first, then placed */
  i32 threshold = level * 5;
  i32 *start = alloc((unsigned long)(threshold + 2) * 4);
  __builtin_memset(start, 0, (unsigned long)(threshold + 2) * 4);
  i32 *pairs = 0;
  i32 total = 0;
  for (i32 placing = 0; placing < 2; placing++) {
    if (placing) {
      for (i32 d = 1; d <= threshold + 1; d++) start[d] += start[d - 1];
      total = start[threshold];
      pairs = alloc((unsigned long)total * 8);
      for (i32 d = threshold; d > 0; d--) start[d] = start[d - 1];
      start[0] = 0;
    }
    for (i32 i = 0; i < count; i++) {
      if (data[i * 4 + 3] < 128) continue;
      i32 next[2] = {(i + 1) % width ? i + 1 : -1, i + width < count ? i + width : -1};
      for (i32 n = 0; n < 2; n++) {
        i32 j = next[n];
        if (j < 0 || data[j * 4 + 3] < 128) continue;
        i32 d = 0;
        for (i32 c = 0; c < 3; c++) d = imax(d, __builtin_abs(data[i * 4 + c] - data[j * 4 + c]));
        if (d > threshold) continue;
        if (placing) {
          i32 at = start[d]++;
          pairs[at * 2] = i;
          pairs[at * 2 + 1] = j;
        } else {
          start[d]++;
        }
      }
    }
  }

  for (i32 e = 0; e < total; e++) {
    i32 a = find_root(parent, pairs[e * 2]);
    i32 b = find_root(parent, pairs[e * 2 + 1]);
    if (a == b) continue;
    f64 averageGap = 0;
    for (i32 c = 0; c < 3; c++)
      averageGap = max2(averageGap, ABS(sum[a * 3 + c] / size[a] - sum[b * 3 + c] / size[b]));
    if (averageGap > threshold) continue;
    if (size[a] < size[b]) {
      i32 swap = a;
      a = b;
      b = swap;
    }
    parent[b] = a;
    size[a] += size[b];
    for (i32 c = 0; c < 3; c++) sum[a * 3 + c] += sum[b * 3 + c];
  }

  for (i32 i = 0; i < count; i++) {
    i32 root = find_root(parent, i);
    for (i32 c = 0; c < 3; c++) result[i * 4 + c] = clamp8(sum[root * 3 + c] / size[root]);
  }
}

/* border pixels move to the zone their similar neighbours are in (see painter/zones.ts) */
void EXPORT(tidy_zone_edges)(i16 *zones, const f32 *pixels, const f64 *zoneColors, i32 width,
                             i32 height, f64 borderCost, f64 edgeSharpness) {
  static const i32 stepX[8] = {1, -1, 0, 0, 1, -1, 1, -1};
  static const i32 stepY[8] = {0, 0, 1, -1, 1, 1, -1, -1};
  static const f64 closeness[8] = {1, 1, 1, 1, 0.6, 0.6, 0.6, 0.6};
  i32 count = width * height;
  i32 nearby[9];
  f64 weights[9];
  for (i32 pass = 0; pass < 6; pass++) {
    i32 moved = 0;
    for (i32 i = 0; i < count; i++) {
      if (zones[i] < 0) continue;
      i32 x = i % width, y = i / width;
      i32 inside = 1;
      for (i32 n = 0; n < 8; n++) {
        i32 nx = x + stepX[n], ny = y + stepY[n];
        if (nx < 0 || ny < 0 || nx >= width || ny >= height) continue;
        i32 zone = zones[ny * width + nx];
        if (zone >= 0 && zone != zones[i]) {
          inside = 0;
          break;
        }
      }
      if (inside) continue;
      i32 found = 0, hasOwn = 0;
      f64 total = 0;
      f64 l = pixels[i * 3], a = pixels[i * 3 + 1], b = pixels[i * 3 + 2];
      for (i32 n = 0; n < 8; n++) {
        i32 nx = x + stepX[n], ny = y + stepY[n];
        if (nx < 0 || ny < 0 || nx >= width || ny >= height) continue;
        i32 p = ny * width + nx;
        if (zones[p] < 0) continue;
        f64 d0 = l - pixels[p * 3], d1 = a - pixels[p * 3 + 1], d2 = b - pixels[p * 3 + 2];
        f64 weight = closeness[n] / (1 + (d0 * d0 + d1 * d1 + d2 * d2) * edgeSharpness);
        i32 slot = 0;
        while (slot < found && nearby[slot] != zones[p]) slot++;
        total += weight;
        if (slot == found) {
          nearby[found] = zones[p];
          weights[found++] = weight;
          if (zones[p] == zones[i]) hasOwn = 1;
        } else {
          weights[slot] += weight;
        }
      }
      if (!hasOwn) {
        nearby[found] = zones[i];
        weights[found++] = 0;
      }
      i32 best = zones[i];
      f64 bestCost = 99;
      for (i32 slot = 0; slot < found; slot++) {
        const f64 *zone = zoneColors + nearby[slot] * 3;
        f64 d0 = l - zone[0], d1 = a - zone[1], d2 = b - zone[2];
        f64 cost = d0 * d0 + 2 * (d1 * d1 + d2 * d2) + borderCost * (total - weights[slot]);
        if (cost < bestCost) {
          bestCost = cost;
          best = nearby[slot];
        }
      }
      if (best != zones[i]) {
        zones[i] = (i16)best;
        moved++;
      }
    }
    if (moved < count * 0.0005) break;
  }
}

/* ---- thin dark strokes of flat art (see lines/thin-strokes.ts) ---- */

static i32 is_black_blend(const u8 *data, i32 i, i32 p, i32 q, const f64 *flat, i32 flats) {
  f64 lowest = 9, highest = 0;
  for (i32 c = 0; c < 3; c++) {
    i32 value = data[i * 4 + c], side1 = data[p * 4 + c], side2 = data[q * 4 + c];
    if (value > imax(side1, side2) + 12) return 0;
    if (imin(side1, side2) > 60) {
      f64 ratio = value / ((side1 + side2) / 2.0);
      lowest = min2(lowest, ratio);
      highest = max2(highest, ratio);
    }
  }
  if (highest - lowest > 0.42 && lowest < 9) return 0;
  for (f64 t = 0; t <= 1; t += 0.125) {
    f64 error = 0;
    for (i32 c = 0; c < 3; c++) {
      f64 mix = data[p * 4 + c] * t + data[q * 4 + c] * (1 - t);
      error = max2(error, ABS(data[i * 4 + c] - mix));
    }
    if (error < 38) return 0;
  }
  i32 own = imax(imax(data[i * 4], data[i * 4 + 1]), data[i * 4 + 2]);
  for (i32 n = 0; n < flats; n++) {
    const f64 *color = flat + n * 3;
    f64 brightest = max2(max2(color[0], color[1]), color[2]);
    f64 ratio = own / brightest;
    if (ratio > 0.66 && ratio < 1.1 && ABS(data[i * 4] - color[0] * ratio) < 42 &&
        ABS(data[i * 4 + 1] - color[1] * ratio) < 42 && ABS(data[i * 4 + 2] - color[2] * ratio) < 42)
      return 0;
  }
  return 1;
}

/* fills `mask` (which starts as zeros) and returns how many pixels it marked */
i32 EXPORT(thin_strokes)(const u8 *data, u8 *mask, i32 width, i32 height, i32 scale,
                         const i32 *reaches, i32 reachCount, const f64 *flat, i32 flats) {
  i32 count = width * height;
  f32 *luma = alloc((unsigned long)count * 4);
  i32 found = 0;
  for (i32 i = 0; i < count; i++) luma[i] = data[i * 4 + 3] < 128 ? -1 : (f32)luma_at(data, i * 4);
  for (i32 y = 0; y < height; y++) {
    for (i32 x = 0; x < width; x++) {
      i32 i = y * width + x;
      f64 value = luma[i];
      if (value < 0 || value > 170) continue;
      for (i32 r = 0; r < reachCount; r++) {
        i32 reach = reaches[r];
        i32 diagonal = (i32)__builtin_ceil(reach * 0.75);
        i32 xs[4] = {reach, 0, diagonal, diagonal};
        i32 ys[4] = {0, reach, diagonal, -diagonal};
        for (i32 n = 0; n < 4; n++) {
          i32 dx = xs[n], dy = ys[n], rise = __builtin_abs(dy);
          if (x - dx < 0 || x + dx >= width || y - rise < 0 || y + rise >= height) continue;
          i32 p = i + dy * width + dx;
          i32 q = i - dy * width - dx;
          f64 darkerSide = min2(luma[p], luma[q]);
          if (darkerSide < 38 || value > darkerSide * 0.74) continue;
          if (!is_black_blend(data, i, p, q, flat, flats)) continue;
          i32 step = ((dy > 0) - (dy < 0)) * width + ((dx > 0) - (dx < 0));
          i32 weak = scale == 1 && value > darkerSide * 0.5 &&
                     !(value <= (f64)luma[i + step] && value < (f64)luma[i - step]);
          mask[i] = weak ? 0 : 1;
          if (mask[i]) {
            found++;
            goto next;
          }
        }
      }
    next:;
    }
  }
  return found;
}

/* ---- choosing paints ---- */

/* The greedy part of choosing colours: adds, one at a time, the paint that lowers the total cost of
   all groups the most. `costs` has one row per paint and one column per group, `weights` how much
   each group counts, `best` the lowest cost of each group so far. Returns the paint with the largest
   gain above `minimum`, or -1; its gain goes to `gainOut`. Paints marked in `skip` are left out. */
i32 EXPORT(best_gain)(const f32 *costs, i32 paints, i32 groups, const f32 *best,
                      const f64 *weights, const u8 *skip, f64 minimum, f64 *gainOut) {
  i32 pick = -1;
  f64 pickGain = minimum;
  for (i32 k = 0; k < paints; k++) {
    if (skip[k]) continue;
    const f32 *cost = costs + (unsigned long)k * groups;
    f64 gain = 0;
    for (i32 i = 0; i < groups; i++) {
      if (cost[i] < best[i]) gain += ((f64)best[i] - (f64)cost[i]) * weights[i];
    }
    if (gain > pickGain) {
      pickGain = gain;
      pick = k;
    }
  }
  *gainOut = pickGain;
  return pick;
}

/* ---- where dots may go (see shading/analyse.ts) ---- */

static inline f64 lab_gap(const f32 *pixels, i32 i, i32 j) {
  f64 d0 = (f64)pixels[j * 3] - pixels[i * 3], d1 = (f64)pixels[j * 3 + 1] - pixels[i * 3 + 1],
      d2 = (f64)pixels[j * 3 + 2] - pixels[i * 3 + 2];
  return d0 * d0 + d1 * d1 + d2 * d2;
}

/* outlines and details; `protect` may be 0, `hard` starts as zeros */
void EXPORT(hard_pixels)(const f32 *pixels, const i16 *indices, const u8 *protect, u8 *hard,
                         i32 width, i32 count) {
  for (i32 i = 0; i < count; i++) {
    if (indices[i] < 0 || (protect && protect[i])) {
      hard[i] = 1;
      continue;
    }
    i32 next[4] = {(i + 1) % width ? i + 1 : -1, i % width ? i - 1 : -1,
                   i + width < count ? i + width : -1, i - width};
    for (i32 n = 0; n < 4; n++) {
      i32 j = next[n];
      if (j >= 0 && (indices[j] < 0 || lab_gap(pixels, i, j) > 0.0045)) {
        hard[i] = 1;
        break;
      }
    }
  }
}

/* how much the colour changes through pixel i along one direction, walking both ways until an edge */
static inline f64 slope_along(const f32 *pixels, const u8 *hard, i32 reach, i32 i, i32 step,
                              i32 position, i32 end) {
  i32 before = 0;
  while (before < reach && before < position && !hard[i - (before + 1) * step]) before++;
  i32 after = 0;
  while (after < reach && position + after + 1 < end && !hard[i + (after + 1) * step]) after++;
  i32 length = before + after;
  if (length < reach) return 0;
  i32 a = (i - before * step) * 3, b = (i + after * step) * 3;
  f64 k = (2.0 * reach) / length;
  f64 d0 = (f64)pixels[a] - pixels[b], d1 = (f64)pixels[a + 1] - pixels[b + 1],
      d2 = (f64)pixels[a + 2] - pixels[b + 2];
  return (d0 * d0 + 2 * (d1 * d1) + 2 * (d2 * d2)) * k * k;
}

/* `inGradient` starts as zeros */
void EXPORT(gradient_pixels)(const f32 *pixels, const u8 *hard, u8 *inGradient, i32 width,
                             i32 height, i32 reach, f64 threshold) {
  for (i32 y = 0; y < height; y++) {
    for (i32 x = 0; x < width; x++) {
      i32 i = y * width + x;
      if (hard[i]) continue;
      f64 slope = slope_along(pixels, hard, reach, i, 1, x, width) +
                  slope_along(pixels, hard, reach, i, width, y, height);
      if (slope > threshold) inGradient[i] = 1;
    }
  }
}

/* in-between pixels join the closer side (see painter/smooth.ts); `result` starts as a copy */
void EXPORT(sharpen_transitions)(const f32 *pixels, f32 *result, const u8 *opaque, i32 width,
                                 i32 height) {
  for (i32 y = 0; y < height; y++) {
    for (i32 x = 0; x < width; x++) {
      i32 i = y * width + x;
      if (!opaque[i]) continue;
      f64 low = 9, high = -9;
      i32 darkest = i, lightest = i;
      for (i32 j = imax(0, y - 1); j <= imin(height - 1, y + 1); j++) {
        for (i32 q = imax(0, x - 1); q <= imin(width - 1, x + 1); q++) {
          i32 p = j * width + q;
          if (!opaque[p]) continue;
          f64 l = pixels[p * 3];
          if (l < low) low = l, darkest = p;
          if (l > high) high = l, lightest = p;
        }
      }
      if (high - low < 0.09) continue;
      i32 side = pixels[i * 3] - low < (high - pixels[i * 3]) * 1.15 ? darkest : lightest;
      for (i32 c = 0; c < 3; c++) result[i * 3 + c] = pixels[side * 3 + c];
    }
  }
}
