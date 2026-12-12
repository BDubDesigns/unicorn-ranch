// The home-screen app's icons (queue 32), drawn from the game's own look: her first unicorn's
// portrait (the portrait tab's camera, view/portrait.ts) on the sky, a rainbow arc behind its head.
// The sizes, framing and colours are data.app.icons. `node tools/icons/make.mjs` opens this page
// headless and writes each icon to public/<dir>; open it on the dev server
// (/tools/icons/icon.html) to see them all, the maskable ones also cut round as a launcher would.
// Not part of the game's build.
import * as THREE from 'three';
import { hex, iconFiles, type IconFile } from '../../src/core/homeApp';
import { parseGameData, rawGameData } from '../../src/data';
import { Materials } from '../../src/view/materials';
import { Portrait } from '../../src/view/portrait';
import { Unicorn } from '../../src/view/unicorn';

const data = parseGameData(rawGameData);
const { look } = data.app.icons;
const colour = (key: string): string => hex(data.palette[key] ?? 0);

/**
 * Her unicorn, drawn on a clear background `look.renderPx` square: the portrait tab's view of its
 * face filling `share` of the width, centred `drop` of the width below the middle, the rest of
 * it round that (its neck runs off the edge). One picture for each share (the maskable ones' is
 * smaller).
 */
async function unicornRenderer(): Promise<(share: number, drop: number) => HTMLCanvasElement> {
  const materials = new Materials(data.palette, data.scene);
  const renderer = new THREE.WebGLRenderer({
    antialias: true,
    alpha: true,
    preserveDrawingBuffer: true,
  });
  const px = look.renderPx;
  renderer.setPixelRatio(1);
  renderer.setSize(px, px, false);
  renderer.setClearColor(0x000000, 0);
  const scene = new THREE.Scene();
  const hemi = new THREE.HemisphereLight(
    data.scene.hemi.sky,
    data.scene.hemi.ground,
    data.scene.hemi.strength,
  );
  const sun = new THREE.DirectionalLight(0xffffff, data.scene.sun.strength);
  sun.position.set(...data.scene.sun.from);
  scene.add(hemi, sun);
  const traits = data.herd[look.unicorn];
  if (!traits) throw new Error(`No unicorn ${look.unicorn} in the herd`);
  const unicorn = await Unicorn.load(
    data.unicorn,
    look.unicorn,
    traits,
    data.wardrobe.horns,
    materials,
  );
  unicorn.play(data.unicorn.clips[0] ?? 'Idle');
  unicorn.update(0);
  scene.add(unicorn.root);
  scene.updateMatrixWorld(true);
  const layer = 5;
  const portrait = new Portrait(data.scene.portrait, 0, unicorn, [hemi, sun], layer);
  return (share, drop) => {
    const camera = portrait.settled(1);
    // A wider lens round the same view, so the view is `share` of the picture, moved down.
    const half = THREE.MathUtils.degToRad(data.scene.portrait.fov / 2);
    camera.fov = THREE.MathUtils.radToDeg(2 * Math.atan(Math.tan(half) / share));
    camera.setViewOffset(px, px, 0, -drop * px, px, px);
    camera.updateProjectionMatrix();
    renderer.render(scene, camera);
    const copy = document.createElement('canvas');
    copy.width = px;
    copy.height = px;
    copy.getContext('2d')?.drawImage(renderer.domElement, 0, 0);
    return copy;
  };
}

/** A colour as CSS with an opacity. */
function rgba(key: string, opacity: number): string {
  const value = data.palette[key] ?? 0;
  const channel = (shift: number): number => (value >> shift) & 0xff;
  return `rgba(${String(channel(16))}, ${String(channel(8))}, ${String(channel(0))}, ${String(opacity)})`;
}

/** One icon: the sky, the rainbow arc, and her unicorn over it (drawn at the icon's scale). */
function drawIcon(picture: HTMLCanvasElement, icon: IconFile, scale: number): string {
  const size = icon.px;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const context = canvas.getContext('2d');
  if (!context) throw new Error('No 2D canvas');
  context.imageSmoothingQuality = 'high';
  const sky = context.createLinearGradient(0, 0, 0, size);
  sky.addColorStop(0, colour(look.sky[0]));
  sky.addColorStop(1, colour(look.sky[1]));
  context.fillStyle = sky;
  context.fillRect(0, 0, size, size);
  const middle = size / 2;
  const arcY = middle + look.arcDrop * size * scale;
  const band = look.bandShare * size * scale;
  look.bands.forEach((key, index) => {
    const radius = look.arcRadius * size * scale - band * (index + 0.5);
    context.beginPath();
    context.arc(middle, arcY, radius, Math.PI, 2 * Math.PI);
    context.lineWidth = band * 1.04;
    context.strokeStyle = colour(key);
    context.stroke();
  });
  context.shadowColor = rgba(look.shadow.colour, look.shadow.opacity);
  context.shadowBlur = look.shadow.blurShare * size;
  context.drawImage(picture, 0, 0, size, size);
  return canvas.toDataURL('image/png');
}

const draw = await unicornRenderer();
const pictures = {
  plain: draw(look.face, look.faceDrop),
  maskable: draw(look.maskableFace, look.faceDrop * (look.maskableFace / look.face)),
};
const icons: Record<string, string> = {};
for (const icon of iconFiles(data.app.icons)) {
  const maskable = icon.kind === 'maskable';
  const url = drawIcon(
    maskable ? pictures.maskable : pictures.plain,
    icon,
    maskable ? look.maskableFace / look.face : 1,
  );
  icons[icon.path] = url;
  const figure = document.createElement('figure');
  if (icon.kind === 'maskable') figure.className = 'round';
  const image = document.createElement('img');
  image.src = url;
  image.width = Math.min(icon.px, 256);
  const caption = document.createElement('figcaption');
  caption.textContent = `${icon.kind} ${String(icon.px)}`;
  figure.append(image, caption);
  document.body.append(figure);
}
(window as Window & { icons?: Record<string, string> }).icons = icons;
document.body.dataset['view'] = 'ready';
