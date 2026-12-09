import * as THREE from 'three';
import type { GameData } from '../data';
import type { Materials } from './materials';

type Card = GameData['wild']['intro']['card'];

/** The 3D layer only the card's last pass sees: the unicorn being introduced, and the lights. */
export const cardLayer = 30;

const vertex = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

// A band: a gradient across it (top to bottom), and dots (screen px apart) that grow along it, as
// on a comic's halftone, when `dots` is above zero.
const bandFragment = /* glsl */ `
  uniform vec3 top;
  uniform vec3 bottom;
  uniform vec3 dotColour;
  uniform float dots;
  uniform float dotPx;
  varying vec2 vUv;
  void main() {
    vec3 colour = mix(bottom, top, vUv.y);
    if (dots > 0.0) {
      vec2 cell = mod(gl_FragCoord.xy, dotPx) / dotPx - 0.5;
      float radius = 0.5 * dots * smoothstep(0.3, 0.7, vUv.x);
      float inDot = 1.0 - smoothstep(radius - 0.06, radius + 0.06, length(cell));
      colour = mix(colour, dotColour, inDot);
    }
    gl_FragColor = vec4(colour, 1.0);
    #include <colorspace_fragment>
  }
`;

// The soft light behind her: white, fading out from the middle.
const glowFragment = /* glsl */ `
  uniform vec3 colour;
  uniform float strength;
  varying vec2 vUv;
  void main() {
    float d = length(vUv - 0.5) * 2.0;
    gl_FragColor = vec4(colour, strength * pow(max(0.0, 1.0 - d), 1.6));
    #include <colorspace_fragment>
  }
`;

/**
 * A wild unicorn's introduction card, like a fighting game's "new challenger": once the camera's
 * in on her, slanted bands slide in across the screen behind her, one after another, with a soft
 * light behind her, and she stands in front of all of it (the ranch, the bands, and the fence's
 * rail too). Drawn in three passes: the ranch as normal, the bands over it (flat, in screen
 * pixels), then only her (and her sparkles) on top, on her own 3D layer. Her name is the page's
 * (main.ts), over everything. The bands are centred on her, so the card frames her wherever the
 * camera puts her; where (CSS px from the top) goes on the page as `--intro-y` for her name.
 */
export class IntroCard {
  readonly #card: Card;
  readonly #scene = new THREE.Scene();
  readonly #camera = new THREE.OrthographicCamera(0, 1, 1, 0, -1, 1);
  readonly #bands: { mesh: THREE.Mesh; band: Card['bands'][number] }[];
  readonly #glow: THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial>;
  /** Who's on the card's layer now (so it's set up once per introduction). */
  #on: THREE.Object3D[] = [];

  constructor(card: Card, materials: Materials) {
    this.#card = card;
    const colour = (name: string): THREE.Color => new THREE.Color(materials.colour(name));
    this.#glow = new THREE.Mesh(
      new THREE.PlaneGeometry(1, 1),
      new THREE.ShaderMaterial({
        vertexShader: vertex,
        fragmentShader: glowFragment,
        uniforms: {
          colour: { value: colour(card.glow.colour) },
          strength: { value: card.glow.strength },
        },
        transparent: true,
        depthTest: false,
        depthWrite: false,
      }),
    );
    this.#bands = card.bands.map((band) => {
      const mesh = new THREE.Mesh(
        new THREE.PlaneGeometry(1, 1),
        new THREE.ShaderMaterial({
          vertexShader: vertex,
          fragmentShader: bandFragment,
          uniforms: {
            top: { value: colour(band.colours[0]) },
            bottom: { value: colour(band.colours[1]) },
            dotColour: { value: colour(band.dots?.colour ?? band.colours[0]) },
            dots: { value: band.dots?.size ?? 0 },
            dotPx: { value: band.dots?.px ?? 1 },
          },
          depthTest: false,
          depthWrite: false,
        }),
      );
      this.#scene.add(mesh);
      return { mesh, band };
    });
    this.#scene.add(this.#glow);
  }

  /**
   * Puts `objects` (her, her sparkles) and `lights` on the card's layer, for its last pass; the
   * last ones put on come off.
   */
  feature(objects: THREE.Object3D[], lights: THREE.Object3D[]): void {
    if (objects.length === this.#on.length && objects.every((o, i) => o === this.#on[i])) return;
    for (const o of this.#on)
      o.traverse((part) => {
        part.layers.disable(cardLayer);
      });
    for (const o of objects)
      o.traverse((part) => {
        if (part.userData['card'] !== false) part.layers.enable(cardLayer);
      });
    for (const light of lights) light.layers.enable(cardLayer);
    this.#on = objects;
  }

  /**
   * Draws the card over the ranch (already drawn), `s` s into it, with the one it's introducing at
   * `centre` (a point in the world), then her on top. `left` s are left of the introduction.
   * Returns whether every band is in place (for the test hook).
   */
  draw(
    renderer: THREE.WebGLRenderer,
    scene: THREE.Scene,
    camera: THREE.Camera,
    centre: THREE.Vector3,
    s: number,
    left: number,
  ): boolean {
    const size = renderer.getSize(new THREE.Vector2());
    const [w, h] = [size.x, size.y];
    const on = centre.clone().project(camera);
    // Screen px, up from the bottom (as the flat camera counts them).
    const y = ((on.y + 1) / 2) * h;
    document.documentElement.style.setProperty('--intro-y', `${String(Math.round(h - y))}px`);
    this.#camera.right = w;
    this.#camera.top = h;
    this.#camera.updateProjectionMatrix();
    const { slideS, outS } = this.#card;
    const span = Math.hypot(w, h) * 1.6;
    let shown = 0;
    let placed = 0;
    for (const { mesh, band } of this.#bands) {
      // In from its side, eased to a stop (a little overshoot); out again at the end, the same way.
      const into = Math.min(1, Math.max(0, (s - band.delayS) / slideS));
      const out = Math.min(1, Math.max(0, (outS - left) / outS));
      const eased = backOut(into);
      const offset = (1 - eased) * span + out * out * -span;
      const side = band.from === 'left' ? -1 : 1;
      const angle = (band.slantDeg * Math.PI) / 180;
      const height = band.height * h;
      // Its middle: `at` of the screen's height above or below hers, then slid along its length.
      const cx = w / 2 + Math.cos(angle) * offset * side;
      const cy = y + band.at * h + Math.sin(angle) * offset * side;
      mesh.position.set(cx, cy, 0);
      mesh.rotation.z = angle;
      mesh.scale.set(span, height, 1);
      mesh.visible = into > 0 && out < 1;
      if (mesh.visible) shown += 1;
      if (into >= 1 && out <= 0) placed += 1;
    }
    const glow = this.#card.glow;
    const grown =
      Math.min(1, Math.max(0, s / slideS)) * (1 - Math.min(1, Math.max(0, (outS - left) / outS)));
    this.#glow.position.set(w / 2, y + glow.at * h, 0);
    // A share of the screen's height, as she is (on a wide screen it would outgrow her by its width).
    this.#glow.scale.setScalar(glow.size * h * grown);
    this.#glow.visible = grown > 0;
    if (shown === 0 && !this.#glow.visible) return false;
    const autoClear = renderer.autoClear;
    renderer.autoClear = false;
    renderer.render(this.#scene, this.#camera);
    // Then her, over everything, lit as on the ranch.
    renderer.clearDepth();
    const layers = camera.layers.mask;
    camera.layers.set(cardLayer);
    renderer.render(scene, camera);
    camera.layers.mask = layers;
    renderer.autoClear = autoClear;
    return placed === this.#bands.length;
  }
}

/** Eases 0 to 1 with a little overshoot at the end, as a card slapped down. */
function backOut(t: number): number {
  const c = 1.4;
  const u = t - 1;
  return 1 + (c + 1) * u * u * u + c * u * u;
}
