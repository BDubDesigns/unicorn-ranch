import * as THREE from 'three';
import type { GameData } from '../data';
import type { Materials } from './materials';

/** The canvas the "!" is drawn on (px): taller than wide, as the mark is. */
const W = 64;
const H = 128;

/**
 * A "!" over her head (her surprise as her unicorn first says hello, in the opening): a sprite
 * that always faces the camera, drawn once on a canvas as a rounded bar and a dot, filled and
 * edged in palette colours (`opening.surprise.pop`). It's sized, risen and faded as the rules say
 * (core/opening.ts `openingSurprise`). Looks only.
 */
export class Exclaim {
  readonly sprite: THREE.Sprite;
  readonly #material: THREE.SpriteMaterial;
  readonly #pop: GameData['opening']['surprise']['pop'];

  constructor(data: GameData, materials: Materials) {
    this.#pop = data.opening.surprise.pop;
    const texture = exclaimTexture(
      materials.colour(this.#pop.fill),
      materials.colour(this.#pop.edge),
    );
    this.#material = new THREE.SpriteMaterial({
      map: texture,
      transparent: true,
      depthWrite: false,
    });
    this.sprite = new THREE.Sprite(this.#material);
    // Its foot at its place, so it grows up from over her head.
    this.sprite.center.set(0.5, 0);
    this.sprite.visible = false;
  }

  /** Shows it at this size (a share of its own), this far risen (m) and this solid; or hides it. */
  show(pop: { scale: number; rise: number; opacity: number } | null): void {
    const shown = pop !== null && pop.scale > 0 && pop.opacity > 0;
    this.sprite.visible = shown;
    document.body.toggleAttribute('data-exclaim', shown);
    if (!shown) return;
    const { size, y } = this.#pop;
    const tall = size * pop.scale;
    this.sprite.scale.set((tall * W) / H, tall, 1);
    this.sprite.position.set(0, y + pop.rise, 0);
    this.#material.opacity = pop.opacity;
  }
}

/** The "!" drawn once: a bar rounded at its ends, narrowing down, and a dot under it, edged. */
function exclaimTexture(fill: number, edge: number): THREE.Texture {
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const draw = canvas.getContext('2d');
  if (draw) {
    const hex = (c: number): string => `#${new THREE.Color(c).getHexString()}`;
    const path = new Path2D();
    // The bar: wide at its top, narrower at its foot.
    const [top, foot] = [14, 84];
    path.moveTo(W / 2 - 17, top + 12);
    path.arc(W / 2, top + 12, 17, Math.PI, 0);
    path.lineTo(W / 2 + 9, foot);
    path.arc(W / 2, foot, 9, 0, Math.PI);
    path.closePath();
    // The dot.
    path.moveTo(W / 2 + 12, 108);
    path.arc(W / 2, 108, 12, 0, Math.PI * 2);
    draw.lineJoin = 'round';
    draw.lineWidth = 12;
    draw.strokeStyle = hex(edge);
    draw.stroke(path);
    draw.fillStyle = hex(fill);
    draw.fill(path);
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}
