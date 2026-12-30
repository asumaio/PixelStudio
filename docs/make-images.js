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
    style: 'anime',
    finish: 'fArt',
    // Lasso outlines of the dress, in pixels of the 1110 px wide original. Its two navy blues
    // share one palette colour; lightening only the dress brings its shadows back.
    lighten: {
      sourceWidth: 1110,
      areas: [
        // skirt and legs, around the apron
        [
          [218, 1145], [195, 1210], [180, 1270], [184, 1308], [232, 1342], [310, 1390],
          [390, 1407], [500, 1400], [600, 1378], [670, 1335], [708, 1280], [712, 1190],
          [705, 1120], [698, 1062], [745, 1095], [865, 1290], [848, 1370], [760, 1450],
          [745, 1600], [760, 2095], [250, 2095], [340, 1472], [200, 1420], [118, 1340],
          [118, 1290], [160, 1180],
        ],
        // bodice and right arm
        [
          [325, 912], [400, 908], [480, 926], [580, 885], [612, 835], [640, 765], [662, 712],
          [800, 712], [822, 830], [800, 866], [850, 975], [770, 1020], [700, 905], [665, 940],
          [610, 985], [500, 975], [420, 965], [335, 975],
        ],
        // left arm
        [[280, 838], [336, 895], [280, 1040], [200, 1000]],
      ],
    },
  },
  flag: { file: 'flag-portugal.svg', width: 440, style: 'flat' },
  wave: {
    file: 'great-wave.jpg',
    width: 440,
    style: 'draw',
    finish: 'fArt',
    adjust: { brightness: 110 },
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
  // tall pictures get narrower panels, but never narrower than their titles
  const panelWidth = Math.max(300, Math.min(440, Math.round((520 * artWidth) / artHeight)));
  const panelHeight = Math.round((panelWidth * artHeight) / artWidth);
  const gap = 12;
  const result = document.createElement('canvas');
  result.width = panelWidth * 4 + gap * 5;
  result.height = panelHeight + 56 + gap;
  const context = result.getContext('2d');
  context.fillStyle = '#14121f';
  context.fillRect(0, 0, result.width, result.height);
  context.font = '600 24px PX';
  context.textAlign = 'center';
  context.textBaseline = 'middle';
  panels.forEach(([title, picture, smooth], n) => {
    const x = gap + n * (panelWidth + gap);
    context.fillStyle = n === 3 ? '#4cf0b0' : '#f4f0ff';
    context.fillText(title, x + panelWidth / 2, 28);
    context.imageSmoothingEnabled = !!smooth;
    context.imageSmoothingQuality = 'high';
    // a light backing, so that transparent pictures read on the dark background
    context.fillStyle = '#e9e7f2';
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
  const height = 520;
  const width = Math.round((height * images[0][1].width) / images[0][1].height);
  const gap = 12;
  const canvas = document.createElement('canvas');
  canvas.width = images.length * (width + gap) + gap;
  canvas.height = height + 56 + gap;
  const context = canvas.getContext('2d');
  context.fillStyle = '#14121f';
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.font = '600 24px PX';
  context.textAlign = 'center';
  context.textBaseline = 'middle';
  images.forEach(([title, image], n) => {
    const x = gap + n * (width + gap);
    context.fillStyle = '#f4f0ff';
    context.fillText(title, x + width / 2, 28);
    context.fillStyle = '#8f8ca3';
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
  const convert = async ({ file, width, style, finish, adjust = {}, lighten }) => {
    await page.evaluate(() => localStorage.clear());
    await page.reload();
    await page.setInputFiles('#file', example(file));
    await done(page);
    await page.fill('#w', String(width));
    await page.press('#w', 'Tab');
    await done(page);
    if (style) await click(`.card[data-id=${style}]`);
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
    if (lighten) {
      const scale = width / lighten.sourceWidth;
      for (const area of lighten.areas) {
        await lasso(area, scale);
        await click('#sBri');
        await click('#sBri');
        await click('#sNone');
      }
      await click('[data-t=pan]');
    }
  };
  const artwork = () => page.evaluate(() => window.pixelStudio.artCanvas(1).toDataURL());

  // side by side comparisons
  for (const [name, recipe] of Object.entries(RECIPES)) {
    await convert(recipe);
    save(name, await page.evaluate(drawComparison));
    console.log(name);
  }

  await page.setViewportSize({ width: 1440, height: 880 });
  const screenshot = async (name) => {
    await page.waitForTimeout(5000); // let the style thumbnails finish
    await page.screenshot({ path: output(name + '.png') });
    console.log(name);
  };

  // the interface
  await convert(RECIPES.anime);
  await screenshot('studio');

  // original and result side by side
  await page.click('[title^="Compare"]');
  await screenshot('compare');

  // editing one area: outline the cat with the lasso, invert, and edit only the background
  await convert(RECIPES.chat);
  const before = await artwork();
  await lasso(CAT_OUTLINE, RECIPES.chat.width / 1108);
  await click('#sInv');
  await screenshot('selection');
  await click('#sGray');
  await click('#sNone');
  save('area', await page.evaluate(sideBySide, [['Before', before], ['Only the background edited', await artwork()]]));
  console.log('area');

  // one image, several styles
  const styles = [];
  for (const [title, style] of [
    ['Anime', 'anime'],
    ['Pop poster', 'poster'],
    ['Black and white', 'mono'],
    ['2-tone stencil', 'stencil'],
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

  console.log('errors', errors);
  await browser.close();
  server.close();
})();
