import * as THREE from 'three';
import { offered, type OutfitChoice } from '../core/home';
import { drawersOf, freshDrawers, openDrawer, type Drawer } from '../core/sets';
import type { GameState } from '../core/state';
import type { GameData } from '../data';
import type { HeroDoll } from './hero';
import { cssColour } from './frameArt';
import { dollStudio } from './likeness';
import { markDetailPath, markPath } from './markShape';
import type { Materials } from './materials';
import type { Pick, Picks } from './picker';
import { umbrellaPicture } from './umbrellaPicture';

/** What the doll draws a picture of: her hair and her shirts (an umbrella's picture is its own SVG). */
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
 * One kind's drawers' state (her shirts' or her umbrellas'), the mirror's and not the save's: the drawer she last tapped open (till
 * she leaves the mirror, when the one holding what she wears opens again), and what she's looked at
 * in each: a drawer that gained shirts since the game started (a present box handing her a holiday's
 * shirts: they're in her closet when the box comes, and count as new once it's open) twinkles
 * till she opens it. What she owned at the game's first frame counts as seen, so a
 * game just opened has nothing new, however old the shirts.
 */
export class OutfitDrawers {
  #chosen: string | null = null;
  #seen: Map<string, Set<string>> | null = null;

  /** She tapped this drawer's tab. */
  choose(id: string): void {
    this.#chosen = id;
  }

  /** The drawer she tapped (null: the one holding what she wears). */
  get chosen(): string | null {
    return this.#chosen;
  }

  /** She's away from the mirror. */
  leave(): void {
    this.#chosen = null;
  }

  /**
   * What she owns, noted at the game's first frame (and any frame she's away from the mirror),
   * less what's still in a present's box (`waiting`: its shirts are in her closet already, but she
   * hasn't seen them yet, so the drawer they're in twinkles once the box is open).
   */
  watch(drawers: readonly Drawer[], waiting: ReadonlySet<string>): void {
    this.#seen ??= new Map(
      drawers.map(({ set, items }) => [
        set.id,
        new Set(items.filter((item) => !waiting.has(item))),
      ]),
    );
  }

  /** The drawers that gained something since she last looked, without her looking now (the kind she isn't at). */
  peek(drawers: readonly Drawer[], waiting: ReadonlySet<string>): Set<string> {
    this.watch(drawers, waiting);
    return freshDrawers(drawers, this.#seen ?? new Map<string, Set<string>>(), null);
  }

  /**
   * The drawers (other than the open one) that gained something since she last looked, then what
   * she's looking at now remembered: the open drawer's things.
   */
  look(drawers: readonly Drawer[], open: string | null, waiting: ReadonlySet<string>): Set<string> {
    this.watch(drawers, waiting);
    const seen = this.#seen ?? new Map<string, Set<string>>();
    const fresh = freshDrawers(drawers, seen, open);
    for (const { set, items } of drawers) if (set.id === open) seen.set(set.id, new Set(items));
    return fresh;
  }
}

/** The kinds of thing she keeps in drawers at her mirror (hair is always in view, in a row of its own). */
export type DrawerKind = 'shirts' | 'umbrellas';

/**
 * Her drawers at the mirror, the mirror's and not the save's: one `OutfitDrawers` for each kind of
 * thing, and which kind is out (the tabs and the open drawer's things show one kind at a time, so
 * her mirror never crowds her out of the glass).
 */
export class OutfitShelves {
  readonly shirts = new OutfitDrawers();
  readonly umbrellas = new OutfitDrawers();
  #kind: DrawerKind = 'shirts';

  /** The kind that's out. */
  get kind(): DrawerKind {
    return this.#kind;
  }

  /** She tapped a kind's button. */
  show(kind: DrawerKind): void {
    this.#kind = kind;
  }

  /** She's away from the mirror: every drawer shut as it was, the shirts out again. */
  leave(): void {
    this.shirts.leave();
    this.umbrellas.leave();
    this.#kind = 'shirts';
  }
}

/**
 * What her mirror at home offers (for the one picker every mirror shares: see `MirrorPicker`): a
 * big round button for each hair style in her closet, then her shirts in drawers (Brandon, Dec 17:
 * "all the Halloween under a pumpkin label that you tap to expand"): a tab for each set she owns a
 * shirt of, a picture on a coloured tab (she can't read), and below it the open drawer's shirts,
 * each a picture of her wearing it, in the order she got them. The drawer holding what she wears is
 * open to begin with; a tap on another tab opens it. What she has on glows. A tap puts it on. Null
 * while she isn't at her mirror. Test hooks: each button's data-wear ("hair:loose", "shirt:sunny",
 * "drawer:christmas").
 *
 * Her umbrellas are kept the same way, in drawers of their own (a picture of each design on its
 * button, the tabs `umbrella-drawer:christmas`), but only one kind's drawers are out at a time, so
 * she always sees herself in the glass: once she owns more than one umbrella, two buttons at the
 * top (`kind:shirts`, `kind:umbrellas`: a picture of her shirt and of her umbrella) choose which.
 */
export function outfitPicks(
  state: GameState,
  data: GameData,
  pictures: OutfitPictures,
  shelves: OutfitShelves,
  choose: (choice: OutfitChoice) => void,
): Picks | null {
  const has = offered(state.closet, data);
  const { hair, shirt, umbrella } = state.hero;
  const { wardrobe } = data;
  const shirtDrawers = drawersOf(
    wardrobe.sets.shirts,
    has.shirts,
    (name) => wardrobe.shirts[name]?.set ?? '',
  );
  const umbrellaDrawers = drawersOf(
    wardrobe.sets.umbrellas,
    has.umbrellas,
    (name) => wardrobe.umbrellas[name]?.set ?? '',
  );
  // (The box already in her hands, and the ones waiting behind it: what's in them is in her closet
  // already, but she hasn't seen it yet.)
  const boxes = [...(state.book?.gift ? [state.book.gift] : []), ...state.gifts];
  const inBoxes = boxes.flatMap((gift) => gift.items);
  const waiting = {
    shirts: new Set(inBoxes.flatMap((item) => (item.kind === 'shirt' ? [item.shirt] : []))),
    umbrellas: new Set(
      inBoxes.flatMap((item) => (item.kind === 'umbrella' ? [item.umbrella] : [])),
    ),
  };
  if (!state.home?.mirror) {
    // Away from the mirror: what she owns is noted (the first frame's is what counts as seen).
    shelves.shirts.watch(shirtDrawers, waiting.shirts);
    shelves.umbrellas.watch(umbrellaDrawers, waiting.umbrellas);
    shelves.leave();
    return null;
  }
  // Her umbrellas are a choice only once she owns more than one; then a button for each kind picks
  // which one's drawers are out, so her mirror shows hair and one kind at a time.
  const both = has.umbrellas.length > 1;
  const kind: DrawerKind = both ? shelves.kind : 'shirts';
  const out = kind === 'shirts' ? shirtDrawers : umbrellaDrawers;
  const outShelves = kind === 'shirts' ? shelves.shirts : shelves.umbrellas;
  const open = openDrawer(out, outShelves.chosen, kind === 'shirts' ? shirt : umbrella);
  const fresh = outShelves.look(out, open?.set.id ?? null, waiting[kind]);
  // Whether the kind that isn't out has drawers she hasn't looked in (its button twinkles).
  const otherFresh =
    both &&
    (kind === 'shirts'
      ? shelves.umbrellas.peek(umbrellaDrawers, waiting.umbrellas)
      : shelves.shirts.peek(shirtDrawers, waiting.shirts)
    ).size > 0;
  const key = [
    'home',
    has.hair.join(','),
    kind,
    both ? 'both' : '',
    out.map((d) => `${d.set.id}:${d.items.join(',')}`).join(' '),
    open?.set.id ?? '',
    [...fresh].join(','),
    String(otherFresh),
    hair,
    shirt,
    umbrella,
  ].join(' ');
  const items = (): Pick[] =>
    kind === 'shirts'
      ? (open?.items ?? []).map((name) => ({
          row: 'shirt',
          drawer: open?.set.id ?? '',
          wear: `shirt:${name}`,
          on: name === shirt,
          label: `shirt ${name}`,
          picture: pictures.picture('shirt', name),
          choose: () => {
            choose({ kind: 'shirt', shirt: name });
          },
        }))
      : (open?.items ?? []).flatMap((name): Pick[] => {
          const look = wardrobe.umbrellas[name];
          if (!look) return [];
          return [
            {
              row: 'umbrella',
              drawer: open?.set.id ?? '',
              wear: `umbrella:${name}`,
              on: name === umbrella,
              label: `umbrella ${name}`,
              picture: umbrellaPicture(look, data.palette),
              choose: () => {
                choose({ kind: 'umbrella', umbrella: name });
              },
            },
          ];
        });
  // The two kind buttons, side by side: a picture of each (what she wears, what she carries).
  const kinds = (): Pick[] => {
    const look = wardrobe.umbrellas[umbrella];
    if (!both || !look) return [];
    return [
      {
        row: 'kind',
        wear: 'kind:shirts',
        on: kind === 'shirts',
        label: 'shirts',
        picture: pictures.picture('shirt', shirt),
        fresh: kind !== 'shirts' && otherFresh,
        choose: () => {
          shelves.show('shirts');
        },
      },
      {
        row: 'kind',
        wear: 'kind:umbrellas',
        on: kind === 'umbrellas',
        label: 'umbrellas',
        picture: umbrellaPicture(look, data.palette),
        fresh: kind !== 'umbrellas' && otherFresh,
        choose: () => {
          shelves.show('umbrellas');
        },
      },
    ];
  };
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
    ...items(),
    // The tabs, over the things: none when there's only one drawer to open.
    ...tabs(
      kind === 'shirts' ? 'drawers' : 'umbrella-drawers',
      kind === 'shirts' ? 'drawer' : 'umbrella-drawer',
      kind,
      out,
      open,
      fresh,
      outShelves,
      data,
    ),
    ...kinds(),
  ];
  return { mirror: 'home', key, picks, rails: true };
}

/** A kind's tabs, in a row of their own: none when there's only one drawer to open. */
function tabs(
  row: string,
  wear: string,
  noun: string,
  drawers: readonly Drawer[],
  open: Drawer | null,
  fresh: ReadonlySet<string>,
  shelves: OutfitDrawers,
  data: GameData,
): Pick[] {
  return (drawers.length > 1 ? drawers : []).map(({ set }) => ({
    row,
    wear: `${wear}:${set.id}`,
    on: set.id === open?.set.id,
    label: `${set.id} ${noun}`,
    picture: tabPicture(set.picture, set.colour, data),
    tab: { colour: cssColour(data.palette, set.colour), fresh: fresh.has(set.id) },
    choose: () => {
      shelves.choose(set.id);
    },
  }));
}

/** A tab's picture: its mark in white, what's drawn over it (a face, a star) cut out in the tab's colour. */
function tabPicture(shape: string, colour: string, data: GameData): string {
  const cut = cssColour(data.palette, colour);
  const detail = markDetailPath(shape, 100);
  return (
    '<svg viewBox="-50 -50 100 100" aria-hidden="true">' +
    `<path d="${markPath(shape, 100)}" fill="#fff"/>` +
    (detail ? `<path d="${detail}" fill="${cut}"/>` : '') +
    '</svg>'
  );
}
