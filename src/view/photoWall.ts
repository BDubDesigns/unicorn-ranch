import * as THREE from 'three';
import type { FamilyPhoto } from '../core/photos';
import type { GameData } from '../data';
import { box } from './buildings';
import type { Materials } from './materials';
import type { PhotoStudio } from './photo';

/** One frame on the wall: its group, the picture in it, and the photo drawn there (or coming). */
interface Hung {
  group: THREE.Group;
  picture: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>;
  /** The photo it shows (the one in `photos` at its place), its picture, and whether it's coming. */
  photo: FamilyPhoto | null;
  target: THREE.WebGLRenderTarget | null;
  drawing: boolean;
}

/**
 * The photo wall in her room (Brandon, Dec 11): her room's bare right-hand wall, in front of the
 * mirror, one frame per wedding (`photos.wall`, in the room's frame). Each photo's drawn once into
 * its own picture as she comes into her room, from its saved copy (see PhotoStudio), and the
 * pictures are thrown away when she goes out again. Test hook: <body>'s data-photos-drawn is how
 * many frames show their photo.
 */
export class PhotoWall {
  readonly group = new THREE.Group();
  readonly #data: GameData;
  readonly #materials: Materials;
  readonly #studio: PhotoStudio;
  readonly #hung: Hung[] = [];
  readonly #blank: THREE.Color;
  #drawn = -1;

  /** `room`: her room's group (the frames hang in its frame). */
  constructor(data: GameData, materials: Materials, studio: PhotoStudio, room: THREE.Object3D) {
    this.#data = data;
    this.#materials = materials;
    this.#studio = studio;
    this.#blank = new THREE.Color(materials.colour(data.photos.wall.mat));
    room.add(this.group);
  }

  /** The pictures on the wall, for a tap (each with its place in `photos` as `userData.photo`). */
  get targets(): THREE.Object3D[] {
    return this.#hung.filter((h) => h.group.visible).map((h) => h.picture);
  }

  /** A photo's picture, once it's drawn (for its big view), or null. */
  picture(index: number): THREE.Texture | null {
    const hung = this.#hung[index];
    return hung?.photo && hung.target ? hung.target.texture : null;
  }

  /** Where a photo's frame hangs (its picture's middle, in the world), or null. */
  frameAt(index: number, target: THREE.Vector3): THREE.Vector3 | null {
    const hung = this.#hung[index];
    return hung?.group.visible ? hung.picture.getWorldPosition(target) : null;
  }

  /**
   * Hangs her photos on the wall and draws any not drawn yet (once each), while she's in her room
   * (`home`); out of it, every picture is thrown away (they're drawn again next time she's in).
   */
  show(renderer: THREE.WebGLRenderer, photos: readonly FamilyPhoto[], home: boolean): void {
    if (!home) {
      this.release();
      return;
    }
    for (const [index, photo] of photos.entries()) {
      const hung = this.#hung[index] ?? this.#hang(index);
      hung.group.visible = true;
      if (hung.photo === photo || hung.drawing) continue;
      hung.drawing = true;
      void this.#studio.draw(renderer, photo).then((target) => {
        hung.drawing = false;
        // (She's gone out meanwhile, or it's a different photo now: throw it away.)
        if (!this.group.visible || !photos.includes(photo)) {
          target.dispose();
          return;
        }
        hung.target?.dispose();
        hung.target = target;
        hung.photo = photo;
        hung.picture.material.map = target.texture;
        hung.picture.material.color.set(0xffffff);
        hung.picture.material.needsUpdate = true;
        this.#tag();
      });
    }
    for (const hung of this.#hung.slice(photos.length)) hung.group.visible = false;
    this.group.visible = true;
    this.#tag();
  }

  /** Throws away every picture (she's left her room). */
  release(): void {
    if (!this.group.visible && this.#drawn <= 0) return;
    this.group.visible = false;
    for (const hung of this.#hung) {
      hung.target?.dispose();
      hung.target = null;
      hung.photo = null;
      hung.picture.material.map = null;
      hung.picture.material.color.copy(this.#blank);
      hung.picture.material.needsUpdate = true;
    }
    this.#tag();
  }

  /** A new frame at a place on the wall: its border, a mat, and the picture's plane. */
  #hang(index: number): Hung {
    const { wall } = this.#data.photos;
    const [w, h] = wall.size;
    const right = this.#data.home.size[0] / 2;
    const { places } = wall;
    const [z, y] = places[index % places.length] ?? [0, 1];
    const on = Math.floor(index / places.length) * wall.more;
    const group = new THREE.Group();
    // On the right-hand wall, facing into the room (its picture toward -x).
    group.position.set(right - wall.depth / 2 - 0.02, y, z + on);
    group.rotation.y = -Math.PI / 2;
    const outer = [w + 2 * (wall.matWidth + wall.frame), h + 2 * (wall.matWidth + wall.frame)];
    const frame = new THREE.Mesh(
      box(outer[0] ?? w, outer[1] ?? h, wall.depth, 0.012),
      this.#materials.get(wall.frameColour),
    );
    const mat = new THREE.Mesh(
      new THREE.PlaneGeometry(w + 2 * wall.matWidth, h + 2 * wall.matWidth),
      this.#materials.get(wall.mat, { rim: false }),
    );
    mat.position.z = wall.depth / 2 + 0.001;
    const picture = new THREE.Mesh(
      new THREE.PlaneGeometry(w, h),
      new THREE.MeshBasicMaterial({ color: this.#blank.clone() }),
    );
    picture.position.z = wall.depth / 2 + 0.002;
    picture.userData['photo'] = index;
    group.add(frame, mat, picture);
    this.group.add(group);
    const hung: Hung = { group, picture, photo: null, target: null, drawing: false };
    this.#hung[index] = hung;
    return hung;
  }

  #tag(): void {
    const drawn = this.#hung.filter((h) => h.group.visible && h.target !== null).length;
    if (drawn === this.#drawn) return;
    this.#drawn = drawn;
    if (drawn > 0) document.body.dataset['photosDrawn'] = String(drawn);
    else delete document.body.dataset['photosDrawn'];
  }
}
