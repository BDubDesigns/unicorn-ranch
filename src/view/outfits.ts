import * as THREE from 'three';
import { offered, type OutfitChoice } from '../core/home';
import type { GameState } from '../core/state';
import type { GameData } from '../data';
import type { HeroDoll } from './hero';
import { dollStudio } from './likeness';
import type { Materials } from './materials';
import type { Pick, Picks } from './picker';
import { umbrellaPicture } from './umbrellaPicture';

type Kind = 'hair' | 'shirt';

/**
 * Pictures of her clothes for her mirror's buttons: her own doll wearing each one, drawn once into
 * a small picture (her head, turned a little, for a hair style, so its bunches or braid show; her
 * shirt from the front, so its patch shows). Drawn from the doll itself, so any hair style or
 * shirt in the wardrobe gets its picture with nothing more to draw. Each is drawn the first time
 * it's asked for and kept.
 */
export class OutfitPictures {
  readonly #data: GameData;
  readonly #renderer: THREE.WebGLRenderer;
  readonly #scene = new THREE.Scene();
  readonly #doll: HeroDoll;
  readonly #camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 10);
  readonly #target: THREE.WebGLRenderTarget;
  readonly #pixels: Uint8Array;
  readonly #kept = new Map<string, string>();
  readonly #was = new THREE.Color();

  constructor(data: GameData, materials: Materials, renderer: THREE.WebGLRenderer) {
    this.#data = data;
    this.#renderer = renderer;
    this.#doll = dollStudio(this.#scene, data, materials);
    const { px } = data.home.picture;
    this.#target = new THREE.WebGLRenderTarget(px, px);
    // Stored as the screen shows colours, so the pixels read back are ready for a picture.
    this.#target.texture.colorSpace = THREE.SRGBColorSpace;
    this.#pixels = new Uint8Array(px * px * 4);
  }

  /** An image of her wearing this hair style or shirt (an `<img>`, for a button). */
  picture(kind: Kind, name: string): string {
    const id = `${kind}:${name}`;
    let url = this.#kept.get(id);
    if (url === undefined) {
      url = this.#draw(kind, name);
      this.#kept.set(id, url);
    }
    return `<img src="${url}" alt="" draggable="false">`;
  }

  /** Draws her in it (the other half of her outfit, her first one) and returns it as a data URL. */
  #draw(kind: Kind, name: string): string {
    const { hero, home } = this.#data;
    const shot = home.picture[kind];
    this.#doll.wearHair(kind === 'hair' ? name : hero.hair);
    this.#doll.wearShirt(kind === 'shirt' ? name : hero.shirt);
    this.#doll.root.rotation.y = shot.yaw;
    // A shirt by itself, as the sticker book's prize box shows one.
    this.#doll.headShown = kind === 'hair';
    const scale = hero.doll.scale;
    const [x, y] = [shot.at[0] * scale, shot.at[1] * scale];
    const h = shot.half * scale;
    const camera = this.#camera;
    camera.left = -h;
    camera.right = h;
    camera.top = h;
    camera.bottom = -h;
    camera.position.set(x, y, 5);
    camera.lookAt(x, y, 0);
    camera.updateProjectionMatrix();
    const renderer = this.#renderer;
    renderer.getClearColor(this.#was);
    const alpha = renderer.getClearAlpha();
    renderer.setRenderTarget(this.#target);
    renderer.setClearColor(0x000000, 0);
    renderer.clear();
    renderer.render(this.#scene, camera);
    const { px } = home.picture;
    renderer.readRenderTargetPixels(this.#target, 0, 0, px, px, this.#pixels);
    renderer.setRenderTarget(null);
    renderer.setClearColor(this.#was, alpha);
    // Into a picture, its rows flipped (the GPU's go bottom up).
    const canvas = document.createElement('canvas');
    canvas.width = px;
    canvas.height = px;
    const context = canvas.getContext('2d');
    if (!context) return '';
    const image = context.createImageData(px, px);
    const row = px * 4;
    for (let r = 0; r < px; r++) {
      image.data.set(this.#pixels.subarray((px - 1 - r) * row, (px - r) * row), r * row);
    }
    context.putImageData(image, 0, 0);
    return canvas.toDataURL('image/png');
  }
}

/**
 * What her mirror at home offers (for the one picker every mirror shares: see `MirrorPicker`): a
 * big round button for each hair style, shirt and umbrella design in her closet, in the order she
 * got them: a picture of her wearing each hair style and shirt, and of each umbrella (open), her
 * hair styles in one row, her shirts in the next and her umbrellas in a third; what she has on or
 * has chosen glows. A tap puts it on. Null while she isn't at her mirror. Test hooks: each button's
 * data-wear ("hair:loose", "shirt:sunny", "umbrella:rainbow").
 */
export function outfitPicks(
  state: GameState,
  data: GameData,
  pictures: OutfitPictures,
  choose: (choice: OutfitChoice) => void,
): Picks | null {
  if (!state.home?.mirror) return null;
  const has = offered(state.closet, data);
  const { hair, shirt, umbrella } = state.hero;
  const key = [
    'home',
    has.hair.join(','),
    has.shirts.join(','),
    has.umbrellas.join(','),
    hair,
    shirt,
    umbrella,
  ].join(' ');
  const picks = (): Pick[] => [
    ...has.hair.map((name) => ({
      row: 'hair',
      wear: `hair:${name}`,
      on: name === hair,
      label: `hair ${name}`,
      picture: pictures.picture('hair', name),
      choose: () => {
        choose({ kind: 'hair', hair: name });
      },
    })),
    ...has.shirts.map((name) => ({
      row: 'shirt',
      wear: `shirt:${name}`,
      on: name === shirt,
      label: `shirt ${name}`,
      picture: pictures.picture('shirt', name),
      choose: () => {
        choose({ kind: 'shirt', shirt: name });
      },
    })),
    ...has.umbrellas.flatMap((name): Pick[] => {
      const look = data.wardrobe.umbrellas[name];
      if (!look) return [];
      return [
        {
          row: 'umbrella',
          wear: `umbrella:${name}`,
          on: name === umbrella,
          label: `umbrella ${name}`,
          picture: umbrellaPicture(look, data.palette),
          choose: () => {
            choose({ kind: 'umbrella', umbrella: name });
          },
        },
      ];
    }),
  ];
  return { mirror: 'home', key, picks };
}
