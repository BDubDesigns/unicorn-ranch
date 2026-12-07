import * as THREE from 'three';
import { loadGameData } from '../data';
import {
  defaultLook,
  girl as girlConfig,
  hairNames,
  hornNames,
  looks,
  palette,
  shirtNames,
  view,
  type HairName,
  type HornName,
  type Look,
  type ShirtName,
} from './config';
import { Girl } from './girl';
import { Materials } from './materials';
import { Unicorn } from './unicorn';

// The style test: the unicorn and the hero side by side in one of three looks (?look=pack, shared
// or plush; plush is the one chosen), with a frame-rate readout. A tap on the scene plays the next
// clip and the buttons change the horn, her hair and her shirt; ?clip=, ?horn=, ?hair= and ?shirt=
// start on one (for screenshots).

const { hero } = loadGameData();
const params = new URLSearchParams(location.search);
const asked = params.get('look');
const look: Look = looks.find((l) => l === asked) ?? defaultLook;
const askedHorn = params.get('horn');
let horn: HornName = hornNames.find((h) => h === askedHorn) ?? 'classic';
let hair: HairName = hairNames.find((h) => h === params.get('hair')) ?? girlConfig.hair;
let shirt: ShirtName = shirtNames.find((s) => s === params.get('shirt')) ?? girlConfig.shirt;
const host = document.getElementById('app');
const hud = document.getElementById('hud');
const wardrobe = document.getElementById('wardrobe');
if (!host || !hud || !wardrobe) throw new Error('Missing #app, #hud or #wardrobe');

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setClearColor(palette.sky);
host.appendChild(renderer.domElement);
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(view.fovDeg, 1, 0.1, 50);
camera.position.set(...view.camera);
camera.lookAt(...view.target);

const [skyLight, groundLight, hemiStrength] = view.hemi;
scene.add(new THREE.HemisphereLight(skyLight, groundLight, hemiStrength));
const sun = new THREE.DirectionalLight(0xffffff, view.sun.strength);
sun.position.set(...view.sun.from);
scene.add(sun);

const materials = new Materials(look);
const ground = new THREE.Mesh(
  new THREE.CircleGeometry(8, 48),
  materials.get('ground', { rim: false }),
);
ground.rotation.x = -Math.PI / 2;
scene.add(ground);

/** A soft round shadow on the ground: far cheaper than a shadow map on a budget tablet. */
function blobShadow(radius: number, at: THREE.Object3D): void {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 64;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('No 2D canvas');
  const gradient = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
  gradient.addColorStop(0, 'rgba(0,0,0,1)');
  gradient.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, 64, 64);
  const shadow = new THREE.Mesh(
    new THREE.PlaneGeometry(radius * 2, radius * 1.4),
    new THREE.MeshBasicMaterial({
      map: new THREE.CanvasTexture(canvas),
      color: palette.shadow,
      transparent: true,
      opacity: view.blobShadow.opacity,
      depthWrite: false,
    }),
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.set(at.position.x, 0.005, at.position.z);
  shadow.rotation.z = -at.rotation.y;
  scene.add(shadow);
}

const girl = new Girl(materials);
girl.wearHair(hair);
girl.wearShirt(shirt);
scene.add(girl.root);
blobShadow(view.blobShadow.girl, girl.root);

function resize(): void {
  const width = Math.max(1, host?.clientWidth ?? 1);
  const height = Math.max(1, host?.clientHeight ?? 1);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, view.maxPixelRatio));
  renderer.setSize(width, height, false);
  camera.aspect = width / height;
  // Portrait screens: widen the view so both characters fit across.
  camera.fov = width < height ? view.fovDeg * Math.min(1.6, height / width / 1.2) : view.fovDeg;
  camera.updateProjectionMatrix();
}
window.addEventListener('resize', resize);
resize();

const unicorn = await Unicorn.load(materials);
scene.add(unicorn.root);
blobShadow(view.blobShadow.unicorn, unicorn.root);

let clipName = unicorn.play(params.get('clip') ?? 'Idle');
renderer.domElement.addEventListener('pointerdown', () => {
  clipName = unicorn.next();
});

/**
 * A row of buttons, one per choice (data-<kind>=<name>), the one worn lit: they swap on the spot,
 * as they will when she earns or unlocks one.
 */
function choices<T extends string>(
  kind: string,
  names: readonly T[],
  worn: T,
  wear: (name: T) => void,
): void {
  const row = document.createElement('div');
  for (const name of names) {
    const button = document.createElement('button');
    button.textContent = name;
    button.dataset[kind] = name;
    if (name === worn) button.className = 'on';
    button.addEventListener('click', () => {
      wear(name);
      for (const other of row.children) other.classList.toggle('on', other === button);
    });
    row.appendChild(button);
  }
  wardrobe?.appendChild(row);
}

unicorn.wearHorn(horn);
choices('horn', hornNames, horn, (name) => {
  horn = name;
  unicorn.wearHorn(name);
});
choices('hair', hairNames, hair, (name) => {
  hair = name;
  girl.wearHair(name);
});
choices('shirt', shirtNames, shirt, (name) => {
  shirt = name;
  girl.wearShirt(name);
});

// Frame rate over the last second, and what one frame costs to draw.
let frames = 0;
let since = performance.now();
let fps = 0;
const timer = new THREE.Timer();
let ready = false;
renderer.setAnimationLoop((time: number) => {
  timer.update(time);
  const dt = Math.min(timer.getDelta(), 0.1);
  unicorn.update(dt);
  girl.update(timer.getElapsed());
  renderer.render(scene, camera);

  frames++;
  const now = performance.now();
  if (now - since >= 1000) {
    fps = (frames * 1000) / (now - since);
    frames = 0;
    since = now;
  }
  const { calls, triangles } = renderer.info.render;
  hud.textContent = `${hero.name} · ${look} · ${horn} horn · ${hair} hair · ${shirt} shirt · ${clipName} · ${fps.toFixed(0)} fps · ${String(calls)} draws · ${String(triangles)} tris · ${renderer.getPixelRatio().toFixed(2)}x`;
  if (!ready) {
    ready = true;
    document.body.dataset['view'] = 'ready';
  }
});
