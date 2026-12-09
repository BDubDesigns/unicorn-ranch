import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { GameData } from '../data';
import type { Materials } from './materials';

/**
 * The brush in her hand in the care view: a plush paddle hairbrush (as the tray and its thought
 * bubble draw it), its handle in her fist and its round head just past her fingertips, so she sees
 * it over the coat, its bristles on the side that touches. Two draws while she holds it (its back
 * and its bristles), none otherwise.
 *
 * Its own frame is her hand's (see CareHand): along her fingers +y, the back of her hand +z; the
 * bristles point -z, the way her palm faces. `palm` is how far her palm is from her hand's middle
 * (m).
 */
export class BrushTool {
  readonly group = new THREE.Group();
  /** How far its bristles' tips are from her hand's middle (m), the way her palm faces. */
  readonly touch: number;
  /** How far along her fingers from her hand's middle its head's middle is (m). */
  readonly reach: number;

  constructor(config: GameData['scene']['brush'], palm: number, materials: Materials) {
    const { length, width, depth, bristle, reach } = config;
    // Its head: a plump round paddle, flat front to back, level with her palm; and its handle,
    // back from it into her fist (mostly hidden by her mitten), the same colour, merged into one.
    const middle = -palm * 0.5;
    const head = new THREE.SphereGeometry(0.5, 20, 12)
      .scale(width, length, depth)
      .translate(0, reach, middle);
    const handle = new THREE.CapsuleGeometry(width * 0.14, reach, 4, 10).translate(
      0,
      reach / 2,
      middle,
    );
    const back = new THREE.Mesh(mergeGeometries([head, handle]), materials.get(config.back));
    // The bristles: a soft pad on its palm side, a little smaller all round, from inside its back
    // (never through it, to her side) out to `bristle` past it.
    const pad = depth * 0.25 + bristle;
    const bristles = new THREE.Mesh(
      new THREE.SphereGeometry(0.5, 16, 10)
        .scale(width * 0.8, length * 0.8, pad)
        .translate(0, reach, middle - depth * 0.25 - pad / 2),
      materials.get(config.bristles),
    );
    this.group.add(back, bristles);
    // Not a target for taps or her hand's aim (her hand finds the unicorn under it), nor in the
    // portrait.
    this.group.traverse((o) => {
      o.raycast = () => undefined;
      o.userData['portrait'] = false;
    });
    this.touch = -middle + depth * 0.5 + bristle;
    this.reach = reach;
    this.group.visible = false;
  }
}

/** A colour (0xRRGGBB) as CSS. */
function css(colour: number): string {
  return `#${new THREE.Color(colour).getHexString()}`;
}

/**
 * A hairbrush, drawn once on a canvas: the picture for "brush me". A round paddle brush on its
 * handle, tipped up to the right, its pad dotted with bristles (the brush kids know from their own
 * hair), in the brush's colours.
 */
export function brushTexture(back: number, bristles: number): THREE.Texture {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const draw = canvas.getContext('2d');
  if (draw) {
    const s = size / 64;
    const deep = `#${new THREE.Color(back).multiplyScalar(0.72).getHexString()}`;
    draw.save();
    draw.translate(32 * s, 32 * s);
    draw.rotate(Math.PI / 4);
    // The handle, down from the head.
    draw.beginPath();
    draw.roundRect(-5 * s, 4 * s, 10 * s, 26 * s, 5 * s);
    draw.fillStyle = css(back);
    draw.fill();
    draw.lineWidth = 2.5 * s;
    draw.strokeStyle = deep;
    draw.stroke();
    // The head: a round paddle, its pad inside, dotted with bristles.
    draw.beginPath();
    draw.ellipse(0, -10 * s, 17 * s, 20 * s, 0, 0, Math.PI * 2);
    draw.fillStyle = css(back);
    draw.fill();
    draw.stroke();
    draw.beginPath();
    draw.ellipse(0, -10 * s, 12 * s, 15 * s, 0, 0, Math.PI * 2);
    draw.fillStyle = `#${new THREE.Color(back).lerp(new THREE.Color(0xffffff), 0.45).getHexString()}`;
    draw.fill();
    draw.fillStyle = css(bristles);
    draw.strokeStyle = deep;
    draw.lineWidth = 1.2 * s;
    for (let y = -21; y <= 1; y += 5.5) {
      for (let x = -8; x <= 8; x += 5.5) {
        if ((x * x) / 144 + ((y + 10) * (y + 10)) / 225 > 0.8) continue;
        draw.beginPath();
        draw.arc(x * s, y * s, 1.9 * s, 0, Math.PI * 2);
        draw.fill();
        draw.stroke();
      }
    }
    draw.restore();
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}
