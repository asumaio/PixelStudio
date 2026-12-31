// Builds the README images:  npm run images
import fs from 'node:fs'
import path from 'node:path'
import { done, launch, open, ROOT, serve } from '../tests/e2e/helpers.js'

const example = (name) => path.join(ROOT, 'docs', 'examples', name);
const output = (name) => path.join(ROOT, 'docs', 'img', name);

// How each example is converted: chosen by eye, after trying the styles and finishes on it.
const RECIPES = {
  anime: {
    file: 'wikipe-tan.png',
    width: 320,
    style: 'mosaic',
    finish: 'fArt',
    adjust: { saturation: 110, brightness: 106 },
  },
  flag: { file: 'flag-portugal.svg', width: 440, style: 'flat' },
  wave: {
    file: 'great-wave.jpg',
    width: 440,
    style: 'mosaic',
    finish: 'fArt',
    adjust: { saturation: 110, brightness: 106 },
  },
  chat: {
    file: 'chat-noir.jpg',
    width: 320,
    style: 'anime',
    finish: 'fSolid',
    adjust: { saturation: 100, brightness: 108 },
  },
  fuji: {
    file: 'red-fuji.jpg',
    width: 440,
    style: 'portrait',
    finish: 'fArt',
    adjust: { smoothing: 3, evenAreas: 3 },
  },
};

// Outline of the black cat, in pixels of the 1108 px wide poster.
const CAT_OUTLINE = [
  [348, 165], [478, 190], [568, 168], [618, 195], [698, 155], [693, 200], [653, 240], [663, 325],
  [618, 360], [663, 440], [663, 500], [648, 590], [558, 680], [513, 800], [508, 930], [496, 1030],
  [523, 1080], [598, 1090], [613, 1162], [518, 1168], [348, 1178], [198, 1185], [148, 1205], [123, 1260],
  [123, 1330], [153, 1405], [218, 1460], [318, 1470], [378, 1435], [396, 1370], [343, 1305], [398, 1280],
  [463, 1360], [450, 1450], [348, 1530], [218, 1540], [108, 1500], [38, 1380], [13, 1230], [23, 1120],
  [38, 1030], [23, 970], [68, 820], [68, 690], [113, 580], [148, 510], [228, 462], [358, 480],
  [408, 360], [383, 320], [388, 240],
];

// Runs inside the page: original, nearest colour, Floyd-Steinberg and Pixel Studio side by side,
// all with the same palette. Returns a PNG data URL.
async function drawComparison() {
  const { state, artCanvas } = window.pixelStudio
  const { artWidth, artHeight, sourceImage, paletteRgb } = state
  const count = artWidth * artHeight;
  const small = document.createElement('canvas');
  small.width = artWidth;
  small.height = artHeight;
  const smallContext = small.getContext('2d');
  smallContext.imageSmoothingQuality = 'high';
  // the alternatives get the same light and colour adjustments as Pixel Studio
  const { brightness, contrast, saturation } = state.settings;
  smallContext.filter = `saturate(${saturation}%) contrast(${contrast}%) brightness(${brightness}%)`;
  smallContext.drawImage(sourceImage, 0, 0, artWidth, artHeight);
  const { data } = smallContext.getImageData(0, 0, artWidth, artHeight);

  const palette = paletteRgb.map((_, k) => k).filter((k) => state.ownedColors.has(k));
  const distance = (a, b) => {
    const mean = (a[0] + b[0]) / 2;
    return (
      (2 + mean / 256) * (a[0] - b[0]) ** 2 +
      4 * (a[1] - b[1]) ** 2 +
      (2 + (255 - mean) / 256) * (a[2] - b[2]) ** 2
    );
  };
  const closestPaletteColor = (rgb) =>
    palette.reduce((best, k) =>
      distance(rgb, paletteRgb[k]) < distance(rgb, paletteRgb[best]) ? k : best,
    );
  // [dx, dy, share of the error]
  const floydSteinberg = [
    [1, 0, 7 / 16],
    [-1, 1, 3 / 16],
    [0, 1, 5 / 16],
    [1, 1, 1 / 16],
  ];
  const nearestOnly = new Int16Array(count);
  const diffused = new Int16Array(count);
  const error = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    const x = i % artWidth;
    nearestOnly[i] = closestPaletteColor([data[i * 4], data[i * 4 + 1], data[i * 4 + 2]]);
    if (data[i * 4 + 3] < 128) {
      nearestOnly[i] = diffused[i] = -1;
      continue;
    }
    const wanted = [0, 1, 2].map((c) =>
      Math.max(0, Math.min(255, data[i * 4 + c] + error[i * 3 + c])),
    );
    const pick = closestPaletteColor(wanted);
    diffused[i] = pick;
    for (const [dx, dy, share] of floydSteinberg) {
      const j = i + dy * artWidth + dx;
      if (x + dx < 0 || x + dx >= artWidth || j >= count) continue;
      for (let c = 0; c < 3; c++) error[j * 3 + c] += (wanted[c] - paletteRgb[pick][c]) * share;
    }
  }

  const canvasOf = (indices) => {
    const canvas = document.createElement('canvas');
    canvas.width = artWidth;
    canvas.height = artHeight;
    const image = new ImageData(artWidth, artHeight);
    indices.forEach((k, i) => {
      if (k >= 0) image.data.set([...paletteRgb[k], 255], i * 4);
    });
    canvas.getContext('2d').putImageData(image, 0, 0);
    return canvas;
  };
  // [title, picture, smooth scaling]
  const panels = [
    ['Original', sourceImage, true],
    ['Nearest colour', canvasOf(nearestOnly)],
    ['Floyd-Steinberg', canvasOf(diffused)],
    ['Pixel Studio', artCanvas(1)],
  ];
  // one screen pixel per art pixel: resizing dotted art draws false squares on it
  const panelWidth = artWidth;
  const panelHeight = Math.round((panelWidth * artHeight) / artWidth);
  const gap = 12;
  const result = document.createElement('canvas');
  result.width = panelWidth * 4 + gap * 5;
  result.height = panelHeight + 56 + gap;
  const context = result.getContext('2d');
  context.fillStyle = '#222222';
  context.fillRect(0, 0, result.width, result.height);
  await document.fonts.load('600 24px Inter');
  context.font = '600 24px Inter';
  context.textAlign = 'center';
  context.textBaseline = 'middle';
  panels.forEach(([title, picture, smooth], n) => {
    const x = gap + n * (panelWidth + gap);
    context.fillStyle = n === 3 ? '#78a6ff' : '#f2f2f2';
    context.fillText(title, x + panelWidth / 2, 28);
    context.imageSmoothingEnabled = !!smooth;
    context.imageSmoothingQuality = 'high';
    // a light backing, so that transparent pictures read on the dark background
    context.fillStyle = '#ebebeb';
    context.fillRect(x, 56, panelWidth, panelHeight);
    context.drawImage(picture, x, 56, panelWidth, panelHeight);
  });
  return result.toDataURL();
}

// Runs inside the page: several [title, data URL] pictures in one row, with titles.
async function sideBySide(pictures) {
  const images = await Promise.all(
    pictures.map(async ([title, url]) => {
      const image = new Image();
      image.src = url;
      await image.decode();
      return [title, image];
    }),
  );
  // the pictures keep their own size, for the same reason
  const height = images[0][1].height;
  const width = Math.round((height * images[0][1].width) / images[0][1].height);
  const gap = 12;
  const canvas = document.createElement('canvas');
  canvas.width = images.length * (width + gap) + gap;
  canvas.height = height + 56 + gap;
  const context = canvas.getContext('2d');
  context.fillStyle = '#222222';
  context.fillRect(0, 0, canvas.width, canvas.height);
  await document.fonts.load('600 24px Inter');
  context.font = '600 24px Inter';
  context.textAlign = 'center';
  context.textBaseline = 'middle';
  images.forEach(([title, image], n) => {
    const x = gap + n * (width + gap);
    context.fillStyle = '#f2f2f2';
    context.fillText(title, x + width / 2, 28);
    context.fillStyle = '#8a8a8a';
    context.fillRect(x, 56, width, height);
    context.imageSmoothingEnabled = false;
    context.drawImage(image, x, 56, width, height);
  });
  return canvas.toDataURL();
}

const save = (name, dataUrl) =>
  fs.writeFileSync(output(name + '.png'), Buffer.from(dataUrl.split(',')[1], 'base64'));

(async () => {
  const browser = await launch();
  const server = await serve();
  const errors = [];
  const page = await open(browser, server.url + '/?test', errors);

  const click = async (selector) => {
    // some buttons sit in a hidden tab: click them from the page
    await page.$eval(selector, (element) => element.click());
    await done(page);
  };
  // where an artwork pixel is on the screen
  const onScreen = async (x, y) => {
    const box = await page.locator('#view').boundingBox();
    const { zoom, panX, panY } = await page.evaluate(() => window.pixelStudio.state);
    return [box.x + panX + x * zoom, box.y + panY + y * zoom];
  };
  // draw a lasso through points given in pixels of the original image
  const lasso = async (outline, scale) => {
    await page.click('[data-t=lasso]');
    const points = [];
    for (const [x, y] of outline) points.push(await onScreen(x * scale, y * scale));
    await page.mouse.move(...points[0]);
    await page.mouse.down();
    for (const point of [...points.slice(1), points[0]]) {
      await page.mouse.move(...point, { steps: 6 });
    }
    await page.mouse.up();
  };
  const useStyle = async (id) => {
    await click(`#styles [data-style=${id}]`);
  };
  const convert = async ({ file, width, style, finish, adjust = {} }) => {
    await page.evaluate(() => localStorage.clear());
    await page.reload();
    await page.setInputFiles('#file', example(file));
    await done(page);
    await page.fill('#w', String(width));
    await page.press('#w', 'Tab');
    await done(page);
    if (style) await useStyle(style);
    if (finish) await click('#' + finish);
    for (const [setting, value] of Object.entries(adjust)) {
      await page.$eval(
        `[data-setting=${setting}]`,
        (input, v) => {
          input.value = v;
          input.dispatchEvent(new Event('input'));
        },
        value,
      );
      await done(page);
    }
  };
  const artwork = () => page.evaluate(() => window.pixelStudio.artCanvas(1).toDataURL());

  // side by side comparisons
  for (const [name, recipe] of Object.entries(RECIPES)) {
    await convert(recipe);
    save(name, await page.evaluate(drawComparison));
    console.log(name);
  }

  await page.setViewportSize({ width: 1440, height: 900 });
  await page.emulateMedia({ colorScheme: 'dark' });
  const screenshot = async (name) => {
    await page.evaluate(() => document.activeElement?.blur());
    await page.waitForTimeout(9000); // let the style thumbnails finish
    await page.screenshot({ path: output(name + '.png') });
    console.log(name);
  };

  // the interface
  await convert(RECIPES.anime);
  // zoom to exactly 100%: the wheel zooms by exp(-deltaY * 0.0015)
  const { zoom } = await page.evaluate(() => window.pixelStudio.state);
  const view = await page.locator('#view').boundingBox();
  await page.mouse.move(view.x + view.width / 2, view.y + view.height / 2);
  await page.mouse.wheel(0, Math.log(zoom) / 0.0015);
  await screenshot('studio');

  // the light theme, and the Export window
  await page.emulateMedia({ colorScheme: 'light' });
  await screenshot('light');
  await page.emulateMedia({ colorScheme: 'dark' });
  await page.click('#export');
  await screenshot('export');
  await page.keyboard.press('Escape');

  // original and result side by side
  await page.click('#cmp');
  await screenshot('compare');

  // editing one area: outline the cat with the lasso, invert, and edit only the background
  await convert(RECIPES.chat);
  const before = await artwork();
  await lasso(CAT_OUTLINE, RECIPES.chat.width / 1108);
  await click('#sInv');
  await screenshot('selection');
  await page.evaluate(() => {
    const input = document.querySelector('[data-setting=grayscale]');
    input.value = 100;
    input.dispatchEvent(new Event('input', { bubbles: true }));
  });
  await page.waitForTimeout(400);
  await page.waitForSelector('#busy', { state: 'hidden' });
  await done(page);
  await click('#sNone');
  save('area', await page.evaluate(sideBySide, [['Before', before], ['Only the background edited', await artwork()]]));
  console.log('area');

  // one image, several styles
  const styles = [];
  for (const [title, style] of [
    ['Anime', 'anime'],
    ['Checkerboard', 'mosaic'],
    ['Pop poster', 'poster'],
    ['Black & white', 'mono'],
    ['Stencil', 'stencil'],
    ['Sticker', 'sticker'],
    ['Retro 8-bit', 'retro'],
  ]) {
    await convert({ file: 'wikipe-tan.png', width: 220, style });
    styles.push([title, await artwork()]);
  }
  save('styles', await page.evaluate(sideBySide, styles));
  console.log('styles');

  // a corner of the painting guide
  await convert(RECIPES.flag);
  await page.click('#export');
  const [download] = await Promise.all([page.waitForEvent('download'), page.click('#xGuide')]);
  const guide = fs.readFileSync(await download.path()).toString('base64');
  save(
    'guide',
    await page.evaluate(async (data) => {
      const image = new Image();
      image.src = 'data:image/png;base64,' + data;
      await image.decode();
      const cell = (image.width - 40) / 440; // close enough to find the coat of arms
      const canvas = document.createElement('canvas');
      canvas.width = 900;
      canvas.height = 460;
      const context = canvas.getContext('2d');
      context.drawImage(image, 135 * cell, 105 * cell, 900, 460, 0, 0, 900, 460);
      return canvas.toDataURL();
    }, guide),
  );
  console.log('guide');

  // the phone layout
  const phone = await browser.newContext({
    viewport: { width: 390, height: 780 },
    deviceScaleFactor: 2,
    isMobile: true,
    hasTouch: true,
    colorScheme: 'dark',
  });
  const small = await phone.newPage();
  small.on('pageerror', (error) => errors.push(error.message));
  await small.goto(server.url + '/?test');
  await small.setInputFiles('#file', example(RECIPES.anime.file));
  await done(small);
  await small.tap('[data-tab=style]');
  await small.$eval('#styles [data-style=anime]', (card) => card.click());
  await done(small);
  await small.waitForTimeout(9000);
  await small.screenshot({ path: output('phone.png') });
  console.log('phone');

  console.log('errors', errors);
  await browser.close();
  server.close();
})();
