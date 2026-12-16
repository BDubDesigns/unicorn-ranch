import { expect, test } from '@playwright/test';
import { expectReady } from './ready';

/**
 * The skyline (data/skyline.ts): the sky, clouds, hills and peaks behind the ranch.
 *
 * Its clouds once flickered (Brandon's phone video, Dec 15): every puff of a cloud was drawn at
 * the same depth, so which of two overlapping puffs won a pixel came down to rounding, and lighter
 * and darker patches inside each cloud changed from frame to frame as they drifted. This looks at
 * nothing but sky, drifts the clouds one frame's worth at a time, and checks no patch of it
 * changes: a drifting cloud's edge moves a fraction of a pixel a frame; a flickering patch is solid.
 * (tools/shots/flicker.mjs makes pictures of the same check.)
 */

interface Hooks {
  pinCamera: (eye: [number, number, number], look: [number, number, number]) => void;
  skyStep: (seconds: number) => void;
}

/**
 * In the page: how many pixels changed between two PNGs (base64) in whole patches: the pixel and
 * all eight round it differ by more than a hair in some channel.
 */
async function patchesChanged([a, b]: [string, string]): Promise<number> {
  const load = async (png: string): Promise<ImageData> => {
    const image = new Image();
    image.src = `data:image/png;base64,${png}`;
    await image.decode();
    const canvas = document.createElement('canvas');
    canvas.width = image.width;
    canvas.height = image.height;
    const context = canvas.getContext('2d');
    if (!context) throw new Error('No 2D canvas');
    context.drawImage(image, 0, 0);
    return context.getImageData(0, 0, image.width, image.height);
  };
  const [first, second] = [await load(a), await load(b)];
  const { width, height, data } = first;
  const changed = new Uint8Array(width * height);
  for (let i = 0; i < width * height; i++) {
    let most = 0;
    for (let c = 0; c < 3; c++) {
      most = Math.max(most, Math.abs((data[i * 4 + c] ?? 0) - (second.data[i * 4 + c] ?? 0)));
    }
    changed[i] = most > 3 ? 1 : 0;
  }
  let solid = 0;
  for (let y = 1; y < height - 1; y++) {
    for (let x = 1; x < width - 1; x++) {
      let all = true;
      for (let dy = -1; dy <= 1 && all; dy++) {
        for (let dx = -1; dx <= 1 && all; dx++) all = changed[(y + dy) * width + x + dx] === 1;
      }
      if (all) solid++;
    }
  }
  return solid;
}

test('the clouds drift without flickering: no patch of sky changes from frame to frame', async ({
  page,
}) => {
  const body = page.locator('body');
  await page.goto('/?named&new&test');
  await expectReady(body);
  // Looking up at the sky north over the barn, where a few clouds are as the game opens, with
  // only the game's canvas showing; the crop is clear of the barn's roof and her unicorn's tab.
  await page.evaluate(() => {
    (window as unknown as Hooks).pinCamera([0, 2, 3], [0, 6.2, -10]);
  });
  await page.addStyleTag({
    content: 'body *:not(canvas):not(:has(canvas)) { visibility: hidden !important; }',
  });
  const size = page.viewportSize() ?? { width: 360, height: 640 };
  const clip = {
    x: 0,
    y: Math.round(size.height * 0.17),
    width: size.width,
    height: Math.round(size.height * 0.36),
  };
  const frame = async (): Promise<string> => {
    await page.evaluate(async () => {
      (window as unknown as Hooks).skyStep(1 / 60);
      await new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)));
    });
    return (await page.screenshot({ clip })).toString('base64');
  };
  // (The first step also stops the clouds drifting by themselves, and lets the camera get there.)
  await frame();
  await page.waitForTimeout(500);
  const frames = [await frame(), await frame(), await frame(), await frame()];
  // There is a cloud in the picture (or the check would pass looking at empty sky): a good share
  // of it is nearly white.
  const white = await page.evaluate(async (png) => {
    const image = new Image();
    image.src = `data:image/png;base64,${png}`;
    await image.decode();
    const canvas = document.createElement('canvas');
    canvas.width = image.width;
    canvas.height = image.height;
    const context = canvas.getContext('2d');
    if (!context) return 0;
    context.drawImage(image, 0, 0);
    const { data } = context.getImageData(0, 0, image.width, image.height);
    let count = 0;
    for (let i = 0; i < data.length; i += 4) {
      if ((data[i] ?? 0) > 215 && (data[i + 1] ?? 0) > 215 && (data[i + 2] ?? 0) > 235) count++;
    }
    return count / (data.length / 4);
  }, frames[0] ?? '');
  expect(white).toBeGreaterThan(0.03);
  for (let i = 0; i + 1 < frames.length; i++) {
    const pair: [string, string] = [frames[i] ?? '', frames[i + 1] ?? ''];
    expect(
      await page.evaluate(patchesChanged, pair),
      `frames ${String(i)} and ${String(i + 1)}`,
    ).toBe(0);
  }
});
