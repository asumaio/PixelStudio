# Motor Artista (experimental)

A second conversion engine that tries to draw like a pixel artist. It is separate from the app: nothing in `src/` uses it.

```
node artist/build.mjs        # writes artist/motor-artista.html, one file, works offline
```

What it does, in order (`core.js`):

1. finds the thin dark strokes of the original (line art, eyelashes, mouths);
2. smooths texture, keeping edges;
3. gives each pixel the dominant colour of its cell, or the in-between tone when neither side dominates;
4. stretches the darks towards black and the lights towards white;
5. redraws the strokes one pixel wide;
6. picks a limited wplace palette;
7. joins pixels into clean patches and repaints lone pixels and teeth.
