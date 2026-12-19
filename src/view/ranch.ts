import * as THREE from 'three';
import { brushThrows, tuftColour, type BrushPart } from '../core/brush';
import { inFrame, sideOf } from '../core/care';
import { screenShape, verticalFov } from '../core/fit';
import type { Looks } from '../core/mixing';
import type { Reaction } from '../core/reactions';
import type { UmbrellaFrame, UmbrellaPlace } from '../core/umbrella';
import { archPoint, byBuilding, inWedding } from '../core/wedding';
import { foalSize, sizeStep } from '../core/growing';
import { thoughtAt, thoughts, wildThoughts, type Thought } from '../core/mood';
import { mangerLanding, mangerPoint, pilePoint } from '../core/hay';
import { onPlot, onRoots, plotThirsty, seedPlots, treeStage, treeThirsty } from '../core/orchard';
import { rewardOf } from '../core/levels';
import {
  inStalls,
  stallOf,
  stallSpot,
  stallsBuilt,
  swapPlaces,
  walkerDoorShutting,
} from '../core/barn';
import { nextStop, panRange, panToStall, rowArrows, rowMiddle, settleRow } from '../core/stallRow';
import { buildings, type Building } from '../core/door';
import { atMirror, type StableState } from '../core/stable';
import { growth } from '../core/farm';
import type { PlotPoint } from '@qcfailed/kit/dig';
import { eating, lessonPassage, sumOf } from '../core/lesson';
import { Rng } from '../core/rng';
import { shakeMove, shakeStart, type Shake } from '../core/shake';
import {
  atStop,
  doorOf,
  doorOpenNow,
  isFull,
  isHungry,
  isThirsty,
  passageOf,
  pickingColour,
  plotWelcomes,
  type GameState,
} from '../core/state';
import { readyCrops } from '../core/greenhouse';
import { atMouth, declines, loves, type Point3 } from '../core/treats';
import {
  pickPose,
  poseNamed,
  blendJoints,
  restJoints,
  twirlJoints,
  twirlLengthS,
  twirlTurn,
} from '../core/twirl';
import { aimOff, defaultSettings, landingPx, type AimTool, type Settings } from '../core/settings';
import { inTrough, intoTrough } from '../core/water';
import { areaAt, headingTo, spotPoint, type Point } from '../core/walk';
import { leadStep, noLead, type Lead } from '../core/lead';
import { railPoint, wildPose } from '../core/wild';
import {
  inviteIds,
  spotNames,
  stallX,
  type cameraModes,
  type Area,
  type GameData,
  type Season,
  type InviteId,
  type Joints,
  type Pose,
  type SpotName,
} from '../data';
import {
  appleTree,
  feed,
  house,
  plots,
  school,
  schoolDoor,
  greenhouse,
  greenhouseDoor,
  greenhouseGlass,
  signpost,
  stable,
  weddingArch,
  stableDoors,
  tap,
  trough,
  valveShape,
} from './buildings';
import { Classroom } from './classroom';
import { DoorFade, SwingingDoor } from './door';
import type { Shot, TourPlace } from '../core/tour';
import { CareHand } from './hand';
import { AimRing } from './aimRing';
import { HayView } from './hay';
import { Hose, type HoseRest } from './hose';
import { PlotView, total } from './plot';
import { TreeView } from './tree';
import { AppleCrates } from './appleCrates';
import { Exclaim } from './exclaim';
import { blobShadow } from './shadow';
import { HeroDoll } from './hero';
import { Character, Figure } from './figure';
import { Likeness } from './likeness';
import { Materials } from './materials';
import { Parts } from './parts';
import { cardLayer, IntroCard } from './introCard';
import { WeddingView, type Partner } from './wedding';
import { PhotoStudio, PictureDrawer } from './photo';
import { PhotoWall } from './photoWall';
import type { FamilyPhoto } from '../core/photos';

/** One of the wedding camera's shots (`wedding.camera`, and `wedding.snap.shot` for the photo). */
type WeddingShot = 'wide' | 'close' | 'foal' | 'snap';
import { Pops } from './pops';
import { acrossScreen } from './fit';
import { TreatView } from './treat';
import { TroughView } from './trough';
import { GateView } from './gate';
import { RimGlow } from './glow';
import { guideCue, lessonRunning } from '../core/guides';
import { inviteCue } from '../core/invites';
import { firstIndex, gateOpen, openingCue, openingSurprise } from '../core/opening';
import {
  fence,
  grove,
  loadNature,
  orchardFence,
  pathStones,
  scenery,
  type OnBytes,
} from './scenery';
import { StableRoom } from './stableRoom';
import { HomeRoom } from './homeRoom';
import { GreenhouseRoom, type Screen as RoomScreen } from './greenhouseRoom';
import { RainView } from './rain';
import { SeasonView } from './season';
import { SnowView } from './snow';
import { SkylineView, treeline } from './skyline';
import { ThoughtBubble, treatTexture } from './thought';
import { OutfitPictures } from './outfits';
import { Unicorn } from './unicorn';
import type { Framing } from './stage';

/** What one frame cost to draw: for the ?hud readout and budget-phone checks. */
export interface FrameStats {
  calls: number;
  triangles: number;
  pixelRatio: number;
}

/**
 * What a tap on the ranch landed on: a spot, one of her unicorns, the wild one at the fence, or a
 * patch of grass.
 */
/** A 3D layer nothing is on: what an empty mirror shows. */
const emptyLayer = 31;

export type Tap =
  | { kind: 'spot'; spot: SpotName }
  | { kind: 'unicorn'; index: number }
  | { kind: 'wild' }
  | { kind: 'plot'; index: number }
  | { kind: 'mirror' }
  | { kind: 'stall'; look: string }
  | { kind: 'garland' }
  | { kind: 'decor'; id: string }
  | { kind: 'photo'; index: number }
  | { kind: 'gate' }
  | { kind: 'ground'; at: Point };

/**
 * Which view the camera is in: following Lara, the whole of the area she's in (the map), or up
 * close at her eyes: caring for a unicorn (the care view), at the trough (the water view), at the
 * orchard's tap (the hose view), at the manger (the hay view), at an apple tree (the tree view)
 * or at a seed plot (the planting view), whenever the state says she's doing that; inside the
 * stable, looking round the room or up at its mirror; in the schoolhouse, at her desk in class; or
 * in her house, looking round her room or over her shoulder into her mirror.
 */
export type CameraMode = (typeof cameraModes)[number];

/**
 * The camera's view for each of the title tour's places: the map's outside (never the follow view,
 * so Play's fly down to her is a swoop to it), and each building's room.
 */
const tourModes: Record<TourPlace, CameraMode> = {
  ranch: 'map',
  stable: 'stable',
  home: 'home',
  school: 'school',
};

/**
 * The camera's lens: how much it shows up and down (degrees), and how far its picture's moved over
 * and up on the screen (CSS px: sideways, a view's subject steps clear of the buttons beside it).
 */
interface Lens {
  fov: number;
  right: number;
  up: number;
}

/** A tap with a hose she can be at: its spot, its view's camera, and its moving parts. */
interface HoseTap {
  spot: { at: Point; yaw: number };
  view: GameData['camera']['water'];
  hose: Hose;
}

/**
 * What the view hands back to the rules: taps on the ranch, and in the care view how long (s) she
 * stroked the unicorn this frame.
 */
export interface Input {
  tap: (tap: Tap) => void;
  stroke: (seconds: number) => void;
  /** At the trough: she turned the valve wheel this far (radians). */
  turn: (radians: number) => void;
  /** At the trough: the hose ran for `seconds`, its water landing at `at` (on the ground). */
  pour: (at: Point | null, seconds: number) => void;
  /** At the manger: a forkful of hay landed at `at` (on the ground). */
  toss: (at: Point | null) => void;
  /** At the orchard's tap: the hose ran for `seconds`, its water landing on the grass at `at`. */
  waterTree: (at: Point | null, seconds: number) => void;
  /** At the apple tree: she tapped a ripe apple, to pick it. */
  pick: () => void;
  /** At the apple tree: a good shake (her finger turned back after a quick swipe across). */
  shake: () => void;
  /** Up close: she let go of the apple in her hand at the unicorn's mouth, to feed it. */
  feed: () => void;
  /**
   * Up close, with the brush: it moved on the unicorn, anywhere on it, for `seconds` (timed as
   * petting is: see `#rubbing`).
   */
  brush: (seconds: number) => void;
  /**
   * At a seed plot, with the shovel: its blade moved from `from` to `to` (m from the plot's middle:
   * x across, z toward the path), through the soil.
   */
  dig: (from: PlotPoint, to: PlotPoint) => void;
  /** At a seed plot: she let go of a seed of this colour over it, into the hole. */
  sow: (seed: string) => void;
  /** At a seed plot: her hand moved from `from` to `to` over its soil (as `dig`'s), pushing dirt. */
  cover: (from: PlotPoint, to: PlotPoint) => void;
  /** In the greenhouse: a seed let go over an empty spot in a bed. */
  plantSeed: (bed: number, spot: number) => void;
  /** In the greenhouse: the can poured on a spot's crop for `seconds`. */
  waterCrop: (bed: number, spot: number) => void;
  /** In the greenhouse: a ready carrot tugged all the way up. */
  harvest: (bed: number, spot: number) => void;
}

/** A tap is a press that lifts this soon (ms), having moved less than this far (px). */
const tapMs = 600;
const tapPx = 14;

/**
 * The ranch, drawn in the plush look: its six spots, the trees and flowers round them, and the hero
 * and her unicorns (and a wild one at the fence). It draws the game state and never changes it: taps are handed back as `Tap`s for
 * the rules to act on, and when the state says she's wearing something new, the view puts it on.
 * The camera follows her up close, or shows the whole ranch as a map.
 */
export class RanchView {
  readonly #renderer: THREE.WebGLRenderer;
  readonly #scene = new THREE.Scene();
  readonly #camera: THREE.PerspectiveCamera;
  readonly #host: HTMLElement;
  readonly #data: GameData;
  readonly #hero: HeroDoll;
  readonly #heroBody: Character;
  /**
   * Each unicorn as drawn, by who it is (a name in the herd): hers, and the wild one that may come
   * to the fence (drawn, once it joins, by the same figure: it's the same unicorn).
   */
  readonly #figures = new Map<string, Figure>();
  /** Each unicorn's looks (its traits in the herd, or a foal's own), for its figure. */
  readonly #looks = new Map<string, Looks>();
  /** Figures being made for unicorns new mid-game (see `addUnicorn`). */
  readonly #adding = new Set<string>();
  /** The wedding: the owl on his stump, the garland, petals and hearts (queue 24). */
  readonly #wedding: WeddingView;
  /** Her finger's dragging the garland (it went down on it). */
  #garlandDrag = false;
  /** Inside the schoolhouse: the classroom, the owl and the apples on her desk. */
  readonly #classroom: Classroom;
  /** Whether one of the owl's lines can be heard now (from the voice): in class, his beak goes. */
  owlSpeaking = false;
  /** Each spot's pieces in a group of its own, so a tap can tell which was hit. */
  readonly #spots: THREE.Group[] = [];
  /** The trough (its walls, post and hose), for where the hose's water lands. */
  readonly #troughSpot: THREE.Group | undefined;
  /** The orchard tap's post and hose curl (the hose's water can hit them). */
  readonly #tapSpot: THREE.Group | undefined;
  /** The apple tree's changing parts, and its crown (trunk, leaves and apples: water hits them). */
  readonly #tree: TreeView;
  /** Her apple crates out on the orchard's lawn, where every tree's picked apples fly (queue 47). */
  readonly #appleCrates: AppleCrates;
  /** The orchard's tap and its hose (the trough's is the trough view's). */
  readonly #tapHose: Hose;
  /** The orchard's seed plots, as she plants them. */
  readonly #plots: PlotView[] = [];
  /** The tree grown in each seed plot (in its seed's colour), once one's planted there. */
  readonly #plotTrees: (TreeView | null)[] = [];
  /**
   * At a seed plot, where her shovel's blade (or her hand) is working, from the plot's middle (m),
   * as last moved: null with no finger down. `dragS` is how long since it last dug (moved toward
   * her through the soil), and `digging` how far her blade is down in the soil (0 to 1, eased).
   */
  #work: { x: number; z: number } | null = null;
  #dragS = Infinity;
  #digging = 0;
  /** This frame's step (s), for what's eased as her hand's aimed. */
  #frameS = 0;
  /** Scratch for aiming her hand at a seed plot (it's done every frame: nothing made each time). */
  readonly #soilPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
  readonly #workPoint = new THREE.Vector3();
  readonly #aimAt = new THREE.Vector3();
  readonly #aimOut = new THREE.Vector3();
  readonly #aimFingers = new THREE.Vector3();
  readonly #worldUp = new THREE.Vector3(0, 1, 0);
  readonly #aimShoulder = new THREE.Vector3();
  /** The seed she's carrying from the tray to the hole (a name in the apples), and its mesh. */
  #seedHeld: string | null = null;
  readonly #seedMesh: THREE.Mesh;
  /** Which seed plot's soil glows (the hose watering it), if any. */
  #plotGlowing: number | null = null;
  /** The apple she just tapped (which one drops into the basket), till it's drawn. */
  #tapped: number | null = null;
  /** Whether she just shook an apple loose (it falls to the grass first), till it's drawn. */
  #knocked = false;
  /** Her finger shaking the apple tree (where it was last, in shares of the screen's shorter side). */
  #shake: { shake: Shake; last: Point } | null = null;
  /** The area the map shows (where she is). */
  #mapArea: Area = 'ranch';
  /** Whether the tree's soil glows (the hose watering its roots). */
  #treeGlowing = false;
  readonly #ground: THREE.Mesh;
  readonly #raycaster = new THREE.Raycaster();
  readonly #hearts: Pops;
  readonly #trough: TroughView;
  /** The gate she first came in by (queue 31): open only while she walks in, then shut for good. */
  readonly #gate: GateView;
  /** The opening's green cue on her first unicorn: a ring of the shared glow round its feet. */
  readonly #cueRing: RimGlow;
  /** What the opening cues now (her unicorn, the trough), if anything. */
  #cue: ReturnType<typeof openingCue> = null;
  /** What a first-time guide cues now (queue 39), if anything. */
  #guideCue: ReturnType<typeof guideCue> = null;
  /** The places' guides' rings (queue 40): round the orchard's tap, and at her mirror's feet. */
  readonly #tapRing: RimGlow;
  /** The buildings' invites' glows (queue 40), round each one's foot. */
  readonly #inviteGlows = new Map<InviteId, RimGlow>();
  readonly #mirrorRing: RimGlow;
  /** Time (s) for the guides' pulse (the apples' swell). */
  #cueS = 0;
  /** The manger's heap and her pitchfork. */
  readonly #hay: HayView;
  /** Whether her fork has a forkful on it, and where its tines are (in the world). */
  #loaded = false;
  readonly #tines = new THREE.Vector3();
  /** Her fork's frame in her hand (its handle along +y from her hand to its tines). */
  readonly #forkAt = new THREE.Matrix4();
  readonly #lights: THREE.Object3D[];
  /** The elements on the page each unicorn's live portrait is drawn behind (its tab's window). */
  #portraitWindows: HTMLElement[] = [];
  /** The "who goes to rest?" card's portrait windows (who, and where), while it's up. */
  #restWindows: readonly { look: string; window: HTMLElement }[] = [];
  #archWindows: readonly { look: string; window: HTMLElement }[] = [];
  /**
   * In the barn: how far along the stall row the view has slid (m, 0 as it comes in), and to
   * where; how far out of its stall each resting unicorn has stepped (0 to 1, eased), and each
   * stall's door is open (likewise); and what each stall's plate shows now (to draw it again only
   * when that changes).
   */
  #pan = 0;
  #panTo = 0;
  /** Who the view last slid to (stepped forward, or swapping), to slide only as that changes. */
  #focused: string | null = null;
  /**
   * A finger swiping the stall row: where it went down (x, CSS px) with the view where it was,
   * whether it's moved far enough to be a swipe, and how fast the view's going (m/s).
   */
  #drag: {
    x0: number;
    pan0: number;
    swiping: boolean;
    at: number;
    t: number;
    speed: number;
  } | null = null;
  /** Whether the stable's mirror shows nobody now (drawn once, as it empties). */
  #mirrorEmpty = false;
  readonly #stepped = new Map<string, number>();
  readonly #stallDoors: number[] = [];
  readonly #plates: string[] = [];
  /** The element on the page a level-up's unicorn is drawn behind (its card's big window). */
  #levelWindow: HTMLElement | null = null;
  /** The naming card's window, where the unicorn she's naming is drawn. */
  #namingWindow: HTMLElement | null = null;
  /** The "All grown up!" card's window (queue 26). */
  #grownWindow: HTMLElement | null = null;
  /** The family photos: drawn once each (the studio), hung in her room, opened big, snapped. */
  readonly #studio: PhotoStudio;
  readonly #photoWall: PhotoWall;
  readonly #pictures = new PictureDrawer();
  /** The windows a photo shows in over the game: opened big, and the snap's (or none). */
  #photoWindow: HTMLElement | null = null;
  #snapWindow: HTMLElement | null = null;
  /** The snap's picture (the photo just taken at a wedding), drawn once; and which photo it is. */
  #snapped: { photo: FamilyPhoto; target: THREE.WebGLRenderTarget | null } | null = null;
  /** How big each unicorn's drawn, easing from one size to the next (see `#grow`). */
  readonly #sizes = new Map<string, { from: number; to: number; s: number }>();
  /** Inside the stable: its room, and its mirror. */
  readonly #room: StableRoom;
  /** In her house: her room, and her mirror. */
  readonly #homeRoom: HomeRoom;
  /** Inside the greenhouse (queue 34): its beds, the seed basket, the can, her basket. */
  readonly #greenhouse: GreenhouseRoom;
  /** The 🥕 bubble over the greenhouse's roof on the ranch while crops are ready. */
  readonly #roofBubble: ThoughtBubble;
  /** Each crop's picture for the roof bubble, by its name. */
  readonly #cropPictures = new Map<string, THREE.Texture>();
  /** How long the roof bubble's shown (s), to turn between crops that are ready together. */
  #roofS = 0;
  /** Pictures of her in each hair style and shirt, for her mirror's buttons. */
  readonly outfits: OutfitPictures;
  /** How long (s) since she last put something on at her mirror (she turns round once). */
  #twirlS = Infinity;
  /** A twirl that's waiting for her umbrella to be put away. */
  #twirlWaits = false;
  /**
   * The dance pose she twirls in (one picked at random each twirl, never the last one again, from
   * the seeded randomness), unless a ?pose= link pins one; and her arms and legs as they hang.
   */
  #pose: Pose | null = null;
  #pinnedPose: Pose | null = null;
  readonly #poses: Rng;
  readonly #rest: Joints;
  /** The "!" over her head as her first unicorn says hello (the opening). */
  readonly #exclaim: Exclaim;
  /** Whether her doll was drawn in her room last frame. */
  #heroAtHome = false;
  /**
   * Going in or out of a building's door (the stable's, the schoolhouse's): the fade, and the view
   * on the other side (the camera cuts there at the fade's darkest).
   */
  readonly #fade = new DoorFade<CameraMode>(document.getElementById('fade'));
  /** Each building's door (the barn's two, the schoolhouse's one), swinging on its hinges. */
  readonly #doors = new Map<Building, SwingingDoor>();
  /** The sky-and-ground light, warmer from below while the camera's inside the stable. */
  readonly #hemi: THREE.HemisphereLight;
  /** Whose light and background are drawn: the stable's, the classroom's, her room's or the ranch's (outside). */
  #litInside: 'stable' | 'school' | 'home' | 'greenhouse' | 'ranch' = 'ranch';
  /** In class, how far its muzzle is from the apple it's eating (see `muzzleGap`). */
  #muzzleGap: { apple: number; step: string; t: number; m: number } | null = null;
  /** The level-up as last drawn ("index:level"), and how long (s) since its last burst. */
  #levelSeen: string | null = null;
  #burstS = 0;
  /** Whether this level-up's swap has had its poof. */
  #poofed = false;
  /** Turning the valve wheel: the finger's last angle round its middle on the screen. */
  #turning: { angle: number } | null = null;
  /** Where she aims the hose's water, while she holds it. */
  readonly #aim = new THREE.Vector3();
  /** A stand-in for the camera where the water view ends up (for where the hose lies put down). */
  readonly #restCamera = new THREE.PerspectiveCamera();
  /** Whether it's landing in the trough (it went in through the opening, not under it). */
  #aimIn = false;
  /** The state as last drawn (for input between frames: is the valve at a stop?). */
  #state: GameState | undefined;
  /** Lara's picture, for a unicorn's bubble when it wants her. */
  readonly #likeness: Likeness;
  #input: Input | undefined;
  /** When (ms) the finger last moved, in the care view: still moving lately is stroking. */
  #movedAtMs = -Infinity;
  /** Whether her hand is on the unicorn this frame, and how far it is from the camera. */
  #onUnicorn = false;
  #reach = 1.5;
  /** Stroking a unicorn that's full of love: how long since the last sparkles (s). */
  #sparkleS = 0;
  /** Whether the unicorn she's with was full of love, as last drawn. */
  #fullSeen = true;
  readonly #hand: CareHand;
  /** Her settings (queue 43): where every tool lands above her finger. */
  #settings: Settings = defaultSettings();
  /** With the aim off, the ring round where things land (under her finger). */
  readonly #aimRing: AimRing;
  /** Where the finger is on the screen (CSS px) while it's down, in the care view. */
  #finger: { x: number; y: number } | null = null;
  /** Where her hand last touched the unicorn. */
  readonly #touched = new THREE.Vector3();
  /** Which part of it her hand is on, and how far along its run of colours (see tuftColour). */
  #touchedHair: { part: BrushPart; share: number } = { part: 'coat', share: 0 };
  /** The colour of the last wisps of hair brushing threw, and the part they came off (for the tests). */
  #tuftColour: string | null = null;
  #tuftPart: BrushPart | null = null;
  /** Brushing: where her finger was last frame (null when it wasn't on it). */
  #brushFinger: { x: number; y: number } | null = null;
  /** Brushing: how long since its last sparkles (s). */
  #brushS = 0;
  /** The unicorn she's with and how tangled it was, as last drawn (null with none). */
  #tanglesSeen: { index: number; tangles: number } | null = null;
  /** Brushed full: its shimmer sweeping through it, how far (s), and how many points it's lit. */
  #sweep: { s: number; lit: number } | null = null;
  /**
   * How many bursts of sparkles and of tufts brushing has thrown, and shimmers swept (for the
   * tests).
   */
  #brushBursts = 0;
  #tuftBursts = 0;
  #shimmers = 0;
  /** Each unicorn's hearts as last drawn: when the state's go up, hearts pop. */
  #heartsSeen: number[] | undefined;
  /** Where the camera was before a wild one's introduction (it goes back there after). */
  #beforeIntro: CameraMode = 'follow';
  /** How long (s) since the introduction's last sparkles. */
  #introSparkleS = 0;
  /** A wild one's introduction card: the bands behind it, and it drawn over them. */
  readonly #card: IntroCard;
  /** The wild one's hearts as last drawn (null with none at the fence): her apples pop hearts. */
  #wildHeartsSeen: number | null = null;
  /** The view's own clock (s): breathing, blinking and swinging hair. Looks only. */
  #timeS = 0;
  /** The apple in her hand (and its gulp into the unicorn's mouth), and the glow round its mouth. */
  readonly #treat: TreatView;
  /** The apple in her hand as last drawn (a name in the apples), or null. */
  #heldApple: string | null = null;
  /**
   * Where (CSS px) the finger carrying an apple from the tray brought it out of the row, while it
   * does: only an apple carried out of the row is drawn in the view, and only one can be fed.
   */
  #carry: { x: number; y: number } | null = null;
  /** Where the apple in her hand is drawn now. */
  readonly #applePoint = new THREE.Vector3();
  /** Just fed: where its mouth was, and whether the apple was its favourite (for the hearts). */
  #fed: { at: THREE.Vector3; loved: boolean } | null = null;

  #mode: CameraMode = 'follow';
  /** Where the camera is and what it looks at now, and where a swoop between views started. */
  readonly #eye = new THREE.Vector3();
  #pinnedView: { eye: THREE.Vector3; look: THREE.Vector3 } | null = null;
  #pinnedOn: string | null = null;
  /**
   * How far each of a couple has stepped from where the rules stand it, at their wedding (m: in
   * toward the other, and to its own right).
   */
  readonly #stepIn = new Map<string, [number, number]>();
  /** The wedding's camera: the shot it's moving to, where it moved from, and how far through (s). */
  #shot: WeddingShot = 'wide';
  readonly #shotEye = new THREE.Vector3();
  readonly #shotLook = new THREE.Vector3();
  #shotS = Infinity;
  readonly #look = new THREE.Vector3();
  readonly #fromEye = new THREE.Vector3();
  readonly #fromLook = new THREE.Vector3();
  /** Where the camera settles up close (the care or water view). */
  readonly #closeEye = new THREE.Vector3();
  /** How far through a swoop between views (s); past its length it's done. */
  #swoopS = Infinity;
  /** How long the swoop going now takes (s): `camera.swoopS`, or Play's fly down to her. */
  #swoopLength = 0;
  /**
   * The title's tour (queue 30), while it plays: the camera's on it, not on the state's view (the
   * game stands still behind the title; nothing here changes it).
   */
  #tour: { place: TourPlace; shot: Shot } | null = null;
  #placed = false;
  /** How far ahead of her the follow camera looks (core/lead.ts), and where she was last frame. */
  #lead: Lead = noLead;
  #leadFrom: Point | null = null;

  /** How far ahead of her the follow camera's looking now (x, z m), for tests. */
  get lead(): Point {
    return this.#lead.at;
  }
  /** The screen's size (CSS px), and the camera's lens on it: eased with the swoop, as its place. */
  #size: [number, number] = [1, 1];
  readonly #lens: Lens = { fov: 50, right: 0, up: 0 };
  readonly #fromLens: Lens = { fov: 50, right: 0, up: 0 };
  readonly #toLens: Lens = { fov: 50, right: 0, up: 0 };
  readonly #materials: Materials;
  /** The sky, clouds and hills behind everything outside (and through the greenhouse's glass). */
  readonly #skyline: SkylineView;
  /** The rain (data/weather.ts), and the weather to draw: main.ts sets it each frame. */
  readonly #rain: RainView;
  #weather = { rain: 0, gloom: 0, rainbow: 0 };
  /** The season's snow and decor (data/seasons.ts): main.ts sets the season, and the snow each frame. */
  readonly #snow: SnowView;
  #snowAmount = 0;
  #season: SeasonView | null = null;
  #seasonId: string | null = null;
  /** How far the follow camera's eased back to look up at the rainbow (0 not, 1 all the way). */
  #lift = 0;
  /** The sun, the far grass's haze as it is in fine weather and in rain, and the greenhouse's room. */
  readonly #sun: THREE.DirectionalLight;
  readonly #haze: THREE.Color;
  readonly #rainHaze: THREE.Color;
  readonly #hazeNow = new THREE.Color();
  readonly #greenhouseBox = new THREE.Box3();
  /** The frame round its portrait tab now (a name in the frames). */
  #framed = '';

  private constructor(
    host: HTMLElement,
    data: GameData,
    renderer: THREE.WebGLRenderer,
    materials: Materials,
    unicorns: Unicorn[],
    spots: Map<SpotName, Parts>,
    rest: Parts,
    looks: readonly { look: string; looks: Looks }[],
    gate: GateView,
    skyline: { backdrop: SkylineView; trees: THREE.Group },
  ) {
    this.#materials = materials;
    this.#skyline = skyline.backdrop;
    this.#scene.add(skyline.backdrop.group, skyline.trees);
    this.#gate = gate;
    for (const { look, looks: own } of looks) this.#looks.set(look, own);
    this.#host = host;
    this.#data = data;
    this.#renderer = renderer;
    const { scene } = data;

    this.#camera = new THREE.PerspectiveCamera(scene.fit.verticalDeg, 1, 0.1, scene.fog.far + 10);

    const hemi = new THREE.HemisphereLight(scene.hemi.sky, scene.hemi.ground, scene.hemi.strength);
    const sun = new THREE.DirectionalLight(0xffffff, scene.sun.strength);
    sun.position.set(...scene.sun.from);
    this.#scene.add(hemi, sun);
    this.#lights = [hemi, sun];
    this.#sun = sun;
    this.#haze = new THREE.Color(materials.colour(scene.fog.colour));
    this.#rainHaze = new THREE.Color(materials.colour(data.weather.look.haze));
    this.#rain = new RainView(data.weather.look, materials);
    this.#scene.add(this.#rain.mesh);
    this.#snow = new SnowView(data.seasons.look.snow, materials);
    this.#scene.add(this.#snow.mesh);
    this.#hemi = hemi;

    // The grass: what's drawn has a gap at each seed plot, where the plot's own soil is (its hole
    // goes down past the grass). What taps hit is the whole of it, unseen.
    this.#ground = new THREE.Mesh(new THREE.CircleGeometry(scene.groundRadius, 48));
    this.#ground.rotation.x = -Math.PI / 2;
    this.#ground.visible = false;
    const grass = new THREE.Mesh(
      groundShape(scene.groundRadius, seedPlots(data), data.ranch.plots.size),
      materials.get(scene.ground, { rim: false }),
    );
    grass.rotation.x = -Math.PI / 2;
    grass.raycast = () => undefined;
    this.#scene.add(this.#ground, grass);
    // The far grass fades into its haze, which the skyline's hills stand in, instead of ending.
    this.#scene.fog = new THREE.Fog(
      materials.colour(scene.fog.colour),
      scene.fog.near,
      scene.fog.far,
    );

    // Each spot merged on its own (one mesh per colour), so the phone skips drawing the ones off
    // screen; the trees and flowers all together, and the paths as one mesh. The apple tree's
    // trunk and leaves go in its crown, which sways when she shakes it.
    this.#appleCrates = new AppleCrates(data, materials);
    this.#tree = new TreeView(data, materials, this.#appleCrates);
    for (const [spot, parts] of spots) {
      const group = spot === 'tree' ? this.#tree.crown : new THREE.Group();
      group.userData['spot'] = spot;
      for (const mesh of parts.merge(materials)) group.add(mesh);
      this.#spots.push(group);
      if (spot !== 'tree') this.#scene.add(group);
    }
    for (const mesh of rest.merge(materials)) this.#scene.add(mesh);
    this.#scene.add(pathStones(data.ranch, materials));
    // The barn's doors and the schoolhouse's, apart from the rest of each so they can swing (a tap
    // on one is its building).
    const {
      stable: barn,
      school: schoolHouse,
      house: home,
      greenhouse: glassHouse,
    } = data.ranch.spots;
    const leaves = {
      stable: stableDoors(barn),
      school: schoolDoor(schoolHouse),
      house: schoolDoor(home),
      greenhouse: greenhouseDoor(glassHouse),
    };
    // The greenhouse's glass: one see-through mesh, mint and faint, so its beds show through.
    const glass = new THREE.Mesh(
      greenhouseGlass(glassHouse),
      new THREE.MeshBasicMaterial({
        color: materials.colour(glassHouse.colours['wall'] ?? 'glass'),
        transparent: true,
        opacity: data.greenhouse.glass,
        depthWrite: false,
        side: THREE.DoubleSide,
      }),
    );
    glass.renderOrder = 2;
    this.#spots.find((g) => g.userData['spot'] === 'greenhouse')?.add(glass);
    // The wedding arch's opening is the arch too (a tap through it would land on the grass behind):
    // an unseen pane across it, the arch's own.
    const archSpot = data.ranch.spots.arch;
    const opening = new THREE.Mesh(
      new THREE.PlaneGeometry(archSpot.size[0], archSpot.size[1]),
      new THREE.MeshBasicMaterial({ visible: false }),
    );
    opening.position.set(archSpot.at[0], archSpot.size[1] / 2, archSpot.at[1]);
    opening.rotation.y = archSpot.yaw;
    this.#spots.find((g) => g.userData['spot'] === 'arch')?.add(opening);
    for (const building of buildings) {
      const group = this.#spots.find((g) => g.userData['spot'] === building) ?? this.#scene;
      const spot = data.ranch.spots[building];
      this.#doors.set(building, new SwingingDoor(spot, leaves[building], materials, group));
    }
    this.#troughSpot = this.#spots.find((g) => g.userData['spot'] === 'trough');
    this.#tapSpot = this.#spots.find((g) => g.userData['spot'] === 'tap');

    this.#hero = new HeroDoll(data.hero, data.wardrobe, data.umbrella, materials);
    this.#poses = new Rng(data.home.pose.seed);
    this.#rest = restJoints(data);
    this.#hero.root.add(blobShadow(scene.blobShadow.hero, data, materials));
    this.#exclaim = new Exclaim(data, materials);
    this.#hero.root.add(this.#exclaim.sprite);
    this.#heroBody = new Character(this.#hero.root);
    this.#scene.add(this.#hero.root);

    this.#hearts = new Pops(scene.hearts, 'heart', materials);
    this.#card = new IntroCard(data.wild.intro.card, materials);
    this.#likeness = new Likeness(data, materials);
    const frame = data.frames[data.hero.frame];
    if (!frame) throw new Error(`No frame ${data.hero.frame}`);
    for (const unicorn of unicorns) this.#addFigure(unicorn);
    this.#wedding = new WeddingView(data, materials);
    this.#scene.add(this.#wedding.group);
    this.#scene.add(this.#hearts.group);
    this.#trough = new TroughView(data, materials);
    this.#scene.add(this.#gate.group);
    const { cue } = data.opening;
    this.#cueRing = new RimGlow(
      { ...data.scene.glow, width: cue.width },
      { radius: cue.radius, top: cue.top },
      materials,
    );
    this.#scene.add(this.#cueRing.group);
    const guideCues = data.guides.cue;
    this.#tapRing = new RimGlow(data.scene.glow, guideCues.tap, materials);
    const [tapX, tapZ] = data.ranch.spots.tap.at;
    this.#tapRing.group.position.set(tapX, 0, tapZ);
    this.#scene.add(this.#tapRing.group);
    this.#mirrorRing = new RimGlow(data.scene.glow, guideCues.mirror, materials);
    const { margin, top } = data.guides.invites;
    for (const id of inviteIds) {
      const building = data.ranch.spots[id];
      const [width, , depth] = building.size;
      const glow = new RimGlow(
        data.scene.glow,
        { length: width + margin * 2, width: depth + margin * 2, top },
        materials,
      );
      glow.group.position.set(building.at[0], 0, building.at[1]);
      glow.group.rotation.y = building.yaw;
      this.#inviteGlows.set(id, glow);
      this.#scene.add(glow.group);
    }
    this.#hay = new HayView(data, materials);
    this.#scene.add(...this.#hay.objects);
    this.#scene.add(...this.#tree.objects, this.#appleCrates.group);
    this.#scene.add(...this.#trough.objects);
    const tapSpot = data.ranch.spots.tap;
    this.#tapHose = new Hose(tapSpot, valveShape(0), data.camera.hose.hose, data, materials);
    this.#scene.add(...this.#tapHose.objects);
    // The seed plots (their trees come as they're planted: see #plotTree).
    for (const [index, at] of seedPlots(data).entries()) {
      const plot = new PlotView(data, materials, at, index);
      this.#plots.push(plot);
      this.#plotTrees.push(null);
      this.#scene.add(plot.group);
    }
    this.#seedMesh = new THREE.Mesh(
      new THREE.SphereGeometry(data.scene.plot.seed.size / 2, 14, 10),
      new THREE.MeshToonMaterial({ color: 0xffffff }),
    );
    this.#seedMesh.scale.set(0.75, 1, 0.6);
    this.#seedMesh.visible = false;
    this.#seedMesh.raycast = () => undefined;
    this.#scene.add(this.#seedMesh);

    // Her hand in the care view.
    this.#hand = new CareHand(
      data.camera.hand,
      data.hero.doll.rainbow.arcs,
      data.scene.brush,
      data.scene.plot.shovel,
      materials,
    );
    this.#scene.add(this.#hand.group);
    this.#treat = new TreatView(data, materials);
    this.#scene.add(this.#treat.group);
    this.#classroom = new Classroom(data, materials);
    this.#scene.add(this.#classroom.group);
    this.#room = new StableRoom(data, materials);
    this.#scene.add(this.#room.group);
    this.#room.group.visible = false;
    this.#homeRoom = new HomeRoom(data.home, materials);
    this.#scene.add(this.#homeRoom.group);
    const [mirrorX, , mirrorZ] = data.home.mirror.at;
    this.#mirrorRing.group.position.set(mirrorX, 0, mirrorZ);
    this.#homeRoom.group.add(this.#mirrorRing.group);
    this.#homeRoom.group.visible = false;
    this.#greenhouse = new GreenhouseRoom(data, materials);
    // Its room, floor to ridge and wall to wall: no rain falls in there.
    const [roomW, roomH] = data.greenhouse.size;
    this.#greenhouseBox.setFromPoints([
      this.#greenhouse.point(-roomW / 2, -1, -data.greenhouse.size[2] / 2),
      this.#greenhouse.point(roomW / 2, roomH + data.greenhouse.roof, data.greenhouse.front),
    ]);
    this.#aimRing = new AimRing(data);
    this.#scene.add(this.#greenhouse.group);
    this.#greenhouse.group.visible = false;
    // Its bubble shows the crop that's ready (each in turn, if more than one is), as the unicorns'
    // show what they want.
    const shown = data.greenhouse.beds[0]?.crop ?? '';
    for (const name of new Set(data.greenhouse.beds.map((bed) => bed.crop))) {
      this.#cropPictures.set(name, treatTexture(name, data, materials));
    }
    this.#roofBubble = new ThoughtBubble(
      scene.thought,
      scene.fit.horizontalDeg,
      materials,
      treatTexture(shown, data, materials),
      treatTexture(shown, data, materials),
      {
        back: materials.colour(scene.brush.back),
        bristles: materials.colour(scene.brush.bristles),
      },
    );
    this.#scene.add(this.#roofBubble.group);
    this.#studio = new PhotoStudio(data, materials);
    this.#photoWall = new PhotoWall(data, materials, this.#studio, this.#homeRoom.group);
    this.outfits = new OutfitPictures(data, materials, renderer);

    this.resize();
  }

  /**
   * Builds the ranch into `host`, once the models have loaded, with a unicorn for each of `looks`
   * (names in the herd): hers, and any wild one that may come to the fence.
   */
  static async create(
    host: HTMLElement,
    data: GameData,
    looks: readonly { look: string; looks: Looks }[],
    onBytes?: OnBytes,
  ): Promise<RanchView> {
    const herd = looks
      .filter((u, i) => looks.findIndex((v) => v.look === u.look) === i)
      .map(({ look, looks: traits }) => ({ look, traits }));
    const renderer = new THREE.WebGLRenderer({ antialias: true });
    renderer.info.autoReset = false;
    // Clipping planes cut a forkful's shadow where it falls across the manger's edge (see HayView).
    renderer.localClippingEnabled = true;
    const materials = new Materials(data.palette, data.scene);
    renderer.setClearColor(materials.colour(data.scene.fog.colour));
    host.appendChild(renderer.domElement);
    const [unicorns, nature] = await Promise.all([
      Promise.all(
        herd.map(({ look, traits }) =>
          Unicorn.load(data.unicorn, look, traits, data.wardrobe.horns, materials, onBytes),
        ),
      ),
      loadNature(data.ranch.nature, onBytes),
    ]);
    for (const unicorn of unicorns) unicorn.play(data.unicorn.clips[0] ?? 'Idle');
    const { spots } = data.ranch;
    const built = new Map<SpotName, Parts>([
      ['stable', stable(spots.stable)],
      ['house', house(spots.house)],
      ['school', school(spots.school)],
      ['greenhouse', greenhouse(spots.greenhouse)],
      ['trough', trough(spots.trough)],
      ['feed', feed(spots.feed)],
      ['tree', appleTree(spots.tree)],
      ['field', fence(spots.field, nature)],
      ['grove', grove(spots.grove, nature)],
      ['tap', tap(spots.tap)],
      ['sign', signpost(spots.sign)],
      ['arch', weddingArch(spots.arch, data.wedding.places.stump, data.wedding.places.perch)],
    ]);
    const rest = new Parts()
      .take(scenery(data.ranch, nature))
      .take(plots(data.ranch))
      .take(orchardFence(data.ranch, data.walk.areas.orchard.at, nature));
    const gate = new GateView(data.ranch.gate, nature, materials);
    const skyline = {
      backdrop: new SkylineView(data, materials),
      trees: treeline(data.skyline, nature, materials),
    };
    return new RanchView(
      host,
      data,
      renderer,
      materials,
      unicorns,
      built,
      rest,
      looks,
      gate,
      skyline,
    );
  }

  /** How much of the skyline's rainbow shows (0 none, 1 all). */
  set rainbow(show: number) {
    this.#weather = { ...this.#weather, rainbow: show };
  }

  /**
   * The weather to draw (core/weather.ts; each 0 to 1): how hard it's raining, how grey the sky
   * is, and how much of the rainbow shows. Test hook: <body>'s data-rain and data-rainbow are each
   * as a share of 100 while there's any.
   */
  set weather(weather: { rain: number; gloom: number; rainbow: number }) {
    this.#weather = weather;
  }

  /**
   * Her umbrella as it's held (core/umbrella.ts: `frame` null puts it away). Test hook: <body>'s
   * data-umbrella is the design while it's up (see main.ts, which says how far open it is).
   */
  holdUmbrella(design: string, frame: UmbrellaFrame | null, place?: UmbrellaPlace): void {
    this.#hero.holdUmbrella(design, frame, place);
  }

  /**
   * A unicorn reacts to the rain (core/reactions.ts): its head shakes or it shivers. Whether it
   * did: no, for one that isn't built or isn't on the screen.
   */
  rainReact(look: string, kind: Reaction): boolean {
    const figure = this.#figure(look);
    if (!figure?.shown) return false;
    figure.model.rainReact(kind, this.#data.weather.reactions);
    return true;
  }

  /**
   * The season the ranch is dressed for (data/seasons.ts), or null: its decor built and put up (once:
   * main.ts sets it before the first frame, so the shaders are compiled behind the title). Test
   * hooks: <body>'s data-season is its id while it's up outdoors, data-season-draws what its decor
   * draws in and data-season-bulbs its fairy lights, and data-snow (a share of 100) while it snows.
   */
  set season(season: Season | null) {
    if (this.#season) {
      this.#scene.remove(this.#season.group);
      this.#season = null;
    }
    this.#seasonId = season?.id ?? null;
    if (season) {
      this.#season = new SeasonView(
        season,
        this.#data.seasons.look,
        this.#data.ranch,
        this.#materials,
      );
      this.#scene.add(this.#season.group);
    }
  }

  /**
   * Whether the Christmas tree's lights are on (a tap on it switches them; main.ts keeps the state,
   * for the play session only). Test hook: <body>'s data-tree-lights is "on" or "off" while the
   * tree's up outdoors, the frame it changes.
   */
  set treeLights(on: boolean) {
    if (this.#season) this.#season.treeLights = on;
  }

  /** How hard it's snowing now (0 to 1; core/seasons.ts): main.ts sets it each frame. */
  set snow(amount: number) {
    this.#snowAmount = Math.min(1, Math.max(0, amount));
  }

  /** How far the follow camera's eased back and up to look at the rainbow (0 not, 1 all the way). */
  set lift(share: number) {
    this.#lift = Math.min(1, Math.max(0, share));
  }

  /** The canvas, for listening to taps on. */
  get canvas(): HTMLCanvasElement {
    return this.#renderer.domElement;
  }

  get mode(): CameraMode {
    return this.#mode;
  }

  /**
   * A figure for a unicorn, on its own portrait layer (so its tab shows only it) and one more for
   * its level-up card (all of it), two each after the ranch's.
   */
  #addFigure(unicorn: Unicorn): void {
    const frame = this.#data.frames[this.#data.hero.frame];
    if (!frame) throw new Error(`No frame ${this.#data.hero.frame}`);
    const layer = 1 + this.#figures.size * 2;
    const whole = layer + 1;
    if (whole >= cardLayer) throw new Error('Too many unicorns for a 3D layer each');
    const looks = this.#looks.get(unicorn.look);
    if (!looks) throw new Error(`No looks for ${unicorn.look}`);
    const figure = new Figure(
      unicorn,
      looks,
      this.#data,
      this.#materials,
      this.#likeness.texture,
      this.#materials.colour(frame.window),
      this.#lights,
      layer,
      whole,
    );
    this.#figures.set(unicorn.look, figure);
    this.#scene.add(...figure.objects);
  }

  /**
   * A unicorn new to her mid-game (a foal, born at a wedding): its figure, made from its own looks
   * (the model's loaded once, so this is quick). Until it's ready it isn't drawn.
   */
  async addUnicorn(look: string, looks: Looks): Promise<void> {
    if (this.#figures.has(look) || this.#adding.has(look)) return;
    this.#adding.add(look);
    const { unicorn: config, wardrobe } = this.#data;
    const model = await Unicorn.load(config, look, looks, wardrobe.horns, this.#materials);
    model.play(config.clips[0] ?? 'Idle');
    this.#looks.set(look, looks);
    this.#addFigure(model);
    this.#adding.delete(look);
  }

  /** The figure drawing a unicorn, by who it is. */
  #figure(look: string | undefined): Figure | undefined {
    return look === undefined ? undefined : this.#figures.get(look);
  }

  /**
   * The unicorn she's up close with in the care view: the one she's caring for, or the wild one
   * she's feeding at the fence.
   */
  #near(state: GameState | undefined): Figure | undefined {
    if (!state) return undefined;
    if (state.befriending) return this.#figure(state.wild?.look);
    return state.caring === null ? undefined : this.#figure(state.unicorns[state.caring]?.look);
  }

  /** The tip of the muzzle of the unicorn she's up close with (or the camera's spot, if none). */
  #mouth(): THREE.Vector3 {
    const near = this.#near(this.#state);
    const at = new THREE.Vector3();
    return near ? near.model.nosePosition(at) : at.copy(this.#camera.position);
  }

  /**
   * Switches between following Lara and the whole-ranch map, swooping from one to the other. Test
   * hook: <body>'s data-camera changes in the frame the swoop starts.
   */
  setMode(mode: CameraMode): void {
    if (mode === this.#mode) return;
    this.#mode = mode;
    this.#fromEye.copy(this.#eye);
    this.#fromLook.copy(this.#look);
    Object.assign(this.#fromLens, this.#lens);
    this.#swoopS = 0;
    this.#swoopLength = this.#data.camera.swoopS;
    document.body.dataset['camera'] = mode;
    delete document.body.dataset['mapReady'];
    delete document.body.dataset['careReady'];
    delete document.body.dataset['waterReady'];
    delete document.body.dataset['hoseReady'];
    delete document.body.dataset['hayReady'];
    delete document.body.dataset['treeReady'];
    delete document.body.dataset['plantReady'];
    delete document.body.dataset['introReady'];
    delete document.body.dataset['room'];
    // Test hook: <body>'s data-school while the camera's in class (from the frame it goes in).
    if (mode === 'school') document.body.dataset['school'] = '';
    else delete document.body.dataset['school'];
    this.#finger = null;
    this.#carry = null;
    this.#turning = null;
    this.#shake = null;
    this.#work = null;
    this.#seedHeld = null;
    this.#hand.jump();
    this.#aimIn = false;
    this.#loaded = false;
  }

  /**
   * The title's tour (queue 30): puts the camera at `shot` in `place` (out on the ranch, or inside
   * one of the buildings, in its room's own frame), drawing that room. While it's set, the state's
   * view is ignored (the game stands still behind the title).
   */
  tour(place: TourPlace, shot: Shot): void {
    const mode = tourModes[place];
    if (!this.#tour || this.#mode !== mode) {
      this.setMode(mode);
      // Straight there, no swoop, at the room's own width (as through a door).
      this.#swoopS = Infinity;
      this.#tour = { place, shot };
      this.resize();
    }
    this.#tour = { place, shot };
  }

  /**
   * The tour's over (Play): the camera flies down to her from where it is, over `flyS`. (From
   * outside: main.ts takes the tour back out onto the ranch before it ends.)
   */
  endTour(flyS: number): void {
    if (!this.#tour) return;
    this.#tour = null;
    this.setMode('follow');
    this.#swoopLength = flyS;
    this.resize();
  }

  /** The camera on the tour's shot: in the world out on the ranch, in its room's frame inside. */
  #tourFrame(place: TourPlace, shot: Shot): void {
    const eye = new THREE.Vector3();
    const look = new THREE.Vector3();
    if (place === 'stable') {
      this.#room.point(...shot.eye, eye);
      this.#room.point(...shot.look, look);
    } else if (place === 'home') {
      this.#homeRoom.point(...shot.eye, eye);
      this.#homeRoom.point(...shot.look, look);
    } else if (place === 'school') {
      this.#classroom.world(...shot.eye, eye);
      this.#classroom.world(...shot.look, look);
    } else {
      eye.set(...shot.eye);
      look.set(...shot.look);
    }
    this.#aimLens(this.#toLens);
    Object.assign(this.#lens, this.#toLens);
    this.#useLens();
    this.#eye.copy(eye);
    this.#look.copy(look);
    this.#placed = true;
    this.#camera.position.copy(eye);
    this.#camera.lookAt(look);
  }

  /**
   * Compiles every material's shaders now, every room's (shown or not), so the first look at each
   * doesn't stutter while it's playing (the title's loading bar waits for it).
   */
  async warmUp(): Promise<void> {
    await this.#renderer.compileAsync(this.#scene, this.#camera);
  }

  /**
   * A lower cap on the pixel ratio than the data's (null: the data's own), for the ?perf tour's
   * passes (`logs.perf.passes`): what a lower cap buys on a budget phone.
   */
  set pixelRatioCap(cap: number | null) {
    this.#pixelRatioCap = cap;
    this.resize();
  }
  #pixelRatioCap: number | null = null;

  /** Fits the canvas to its host, with the pixel ratio capped for cheap phones. */
  resize(): void {
    const { scene } = this.#data;
    const width = Math.max(1, this.#host.clientWidth);
    const height = Math.max(1, this.#host.clientHeight);
    const cap = Math.min(scene.maxPixelRatio, this.#pixelRatioCap ?? Infinity);
    this.#renderer.setPixelRatio(Math.min(window.devicePixelRatio, cap));
    this.#renderer.setSize(width, height, false);
    this.#camera.aspect = width / height;
    this.#size = [width, height];
    this.#aimLens(this.#lens);
    this.#useLens();
  }

  /**
   * The lens for the view it's in on this screen, into `lens`: how much it shows up and down (wide
   * enough across and tall enough up and down, whichever the screen's shape limits, and closer in
   * on a phone on its side: `core/fit.ts`; in class and in her room, the room's own fit), and, laid
   * out sideways, how far its subject's moved over to clear the buttons beside it (the view's own
   * `camera.sideways`, in the page's px).
   */
  #aimLens(lens: Lens): void {
    const { scene, camera } = this.#data;
    const [width, height] = this.#size;
    const base =
      this.#mode === 'school'
        ? this.#data.school.room.fit
        : this.#atHome
          ? this.#data.home.fit
          : this.#inGreenhouse
            ? this.#data.greenhouse.fit
            : scene.fit;
    const own = camera.sideways[this.#mode];
    const fit = own?.deg === undefined ? base : { ...base, sidewaysDeg: own.deg };
    const { wide, unit } = screenShape(width, height, scene.page);
    lens.fov = verticalFov(fit, width, height, scene.page);
    lens.right = wide ? (own?.right ?? 0) * unit : 0;
    lens.up = wide ? (own?.up ?? 0) * unit : 0;
  }

  /** Puts the lens on the camera. */
  #useLens(): void {
    const camera = this.#camera;
    const [width, height] = this.#size;
    const { fov, right, up } = this.#lens;
    camera.fov = fov;
    if (right === 0 && up === 0) camera.clearViewOffset();
    else camera.setViewOffset(width, height, -right, up, width, height);
    camera.updateProjectionMatrix();
  }

  /**
   * Hands input back to the rules. On the ranch, a tap says what it landed on (a press that drags
   * or lingers isn't a tap, so a finger resting on the screen does nothing). In the care view her
   * hand follows the finger, and each frame it moves on the unicorn is stroking (see `render`).
   */
  listen(input: Input): void {
    this.#input = input;
    let down: { x: number; y: number; t: number } | undefined;
    const canvas = this.canvas;
    canvas.addEventListener('pointerdown', (event) => {
      // A mouse works as a finger does: its main button only, and the canvas keeps hearing it till
      // it lets go, even over a button or off the window (a finger's held by the canvas it touched
      // anyway; a mouse isn't, so letting go elsewhere left her hand on it).
      if (event.button !== 0) return;
      canvas.setPointerCapture(event.pointerId);
      down = { x: event.clientX, y: event.clientY, t: performance.now() };
      // In the greenhouse: a ripe berry (picked), a seed, the can, or a ready carrot's leaves under
      // her finger.
      if (this.#inGreenhouse) {
        this.#greenhouse.press(event.clientX, event.clientY, this.#roomScreen(), this.#roomInput());
      }
      // In the barn's room, a finger can swipe the stall row (see `#placeInside`).
      this.rowDragStart(event.clientX, event.timeStamp);
      // At a wedding, a finger on the garland picks it up, to drag onto the couple.
      this.#garlandDrag = this.#mode === 'wedding' && this.#onGarland(event.clientX, event.clientY);
      if (this.#close) this.#finger = { x: event.clientX, y: event.clientY };
      // At the apple tree, a tap on a ripe apple picks it; a finger swiping across shakes it.
      if (this.#mode === 'tree') {
        this.#pickAt(event.clientX, event.clientY);
        const at = this.#screenShare(event.clientX, event.clientY);
        this.#shake = { shake: shakeStart(at, event.timeStamp / 1000), last: at };
      }
      // At a seed plot: her shovel's blade (or her hand) goes where she points, on the soil.
      if (this.#mode === 'plant') {
        this.#work = this.#workAt(event.clientX, event.clientY);
        this.#dragS = Infinity;
      }
      // At a tap her hand only shows while it's on the hose or the wheel: it comes straight
      // there, not from where it last was.
      if (this.#hoseTap || this.#mode === 'hay') this.#hand.jump();
      // At a tap, a finger landing on the valve wheel (a big target) turns it.
      const wheel = this.#hoseTap ? this.#wheelOnScreen() : null;
      const off = wheel ? Math.hypot(event.clientX - wheel.x, event.clientY - wheel.y) : Infinity;
      this.#turning =
        wheel && off <= this.wheelGrabPx
          ? { angle: Math.atan2(event.clientY - wheel.y, event.clientX - wheel.x) }
          : null;
    });
    canvas.addEventListener('pointermove', (event) => {
      if (this.#inGreenhouse) {
        this.#greenhouse.drag(event.clientX, event.clientY, this.#roomScreen(), this.#roomInput());
      }
      const finger = this.#finger;
      const turning = this.#turning;
      const wheel = turning ? this.#wheelOnScreen() : null;
      if (turning && wheel) {
        // Round the wheel's middle: the change in angle, the short way round.
        const angle = Math.atan2(event.clientY - wheel.y, event.clientX - wheel.x);
        const turned = Math.atan2(Math.sin(angle - turning.angle), Math.cos(angle - turning.angle));
        turning.angle = angle;
        // On the screen (y down) clockwise is a positive angle; anticlockwise opens the valve.
        const open = -turned;
        if (this.#state && atStop(this.#state, open)) this.#hoseTap?.hose.bump();
        input.turn(open);
      }
      const shaking = this.#mode === 'tree' ? this.#shake : null;
      if (shaking) {
        // Shaking the tree: it leans after her finger, and a good shake knocks an apple loose.
        const at = this.#screenShare(event.clientX, event.clientY);
        const moved = shakeMove(
          shaking.shake,
          at,
          event.timeStamp / 1000,
          this.#data.orchard.shake,
        );
        this.#picked.shake(at[0] - shaking.last[0], moved.good);
        this.#shake = { shake: moved.shake, last: at };
        if (moved.good) {
          this.#knocked = true;
          input.shake();
        }
      }
      if (this.#mode === 'plant' && this.#work) this.#working(event.clientX, event.clientY, input);
      this.rowDragMove(event.clientX, event.timeStamp);
      if (this.#garlandDrag) this.#wedding.hold(this.#garlandUnder(event.clientX, event.clientY));
      if (!this.#close) return;
      if (!finger) return;
      if (event.clientX !== finger.x || event.clientY !== finger.y) {
        this.#movedAtMs = performance.now();
      }
      this.#finger = { x: event.clientX, y: event.clientY };
    });
    // Letting go, she puts the hose down on the grass (see #watering): it never fills the trough
    // by itself, from where it was last aimed.
    const lift = (): void => {
      // At the manger, letting go drops the forkful she's carrying.
      if (this.#mode === 'hay') this.#dropForkful();
      down = undefined;
      this.#finger = null;
      this.#turning = null;
      this.#shake = null;
      this.#work = null;
      this.#aimIn = false;
    };
    canvas.addEventListener('pointercancel', () => {
      this.#greenhouse.cancel();
      this.rowDragEnd(Infinity);
      this.#garlandDrag = false;
      this.#wedding.hold(null);
      lift();
    });
    canvas.addEventListener('pointerup', (event) => {
      const was = down;
      if (this.#inGreenhouse) this.#greenhouse.lift(this.#roomScreen(), this.#roomInput());
      const swiped = this.rowDragEnd(event.timeStamp);
      // The garland let go: over the couple (nearer them than where it waits), it's theirs;
      // anywhere else it floats back to wait.
      if (this.#garlandDrag && this.#wedding.holding) {
        this.#garlandDrag = false;
        this.#wedding.hold(null);
        const couple = this.coupleOnScreen();
        const wait = this.#screenOfPoint(this.#wedding.waiting(new THREE.Vector3()));
        const near = (p: [number, number]): number =>
          Math.hypot(event.clientX - p[0], event.clientY - p[1]);
        if (couple && near(couple) < near(wait)) input.tap({ kind: 'garland' });
        lift();
        down = undefined;
        return;
      }
      this.#garlandDrag = false;
      this.#letGo();
      lift();
      // A swipe of the stall row is never a tap.
      if (swiped) return;
      if (!was || this.#close) return;
      const moved = Math.hypot(event.clientX - was.x, event.clientY - was.y);
      const quick = performance.now() - was.t < tapMs;
      if (moved > tapPx || !quick) return;
      const tap = this.#hit(event.clientX, event.clientY);
      if (tap) input.tap(tap);
    });
  }

  /**
   * The tool tray hands over a finger that's dragged the apple in her hand out of its row: the
   * apple rides on it from here (starting just where she picked it), till `release`.
   */
  grab(clientX: number, clientY: number): void {
    if (this.#mode !== 'care' && this.#mode !== 'plant') return;
    this.#finger = { x: clientX, y: clientY };
    this.#carry = { x: clientX, y: clientY };
  }

  /** At a seed plot, a seed of this colour lifted from the tray's basket (or none). */
  carrySeed(seed: string | null): void {
    this.#seedHeld = this.#mode === 'plant' ? seed : null;
  }

  /** The plot she's planting, as last drawn. */
  #plantingPlot(): GameState['plots'][number] | undefined {
    const state = this.#state;
    return state?.planting && state.plot !== null ? state.plots[state.plot] : undefined;
  }

  /**
   * Where the seed she's carrying is: on the plot's soil plane, a little above it, where her finger
   * points where things land above it (settings.aim, so her finger never hides it or the hole).
   */
  #seedAt(finger: { x: number; y: number }, target: THREE.Vector3): THREE.Vector3 | null {
    const ray = this.#handRay(finger.x, finger.y, this.#landingPx('treeSeed'));
    return ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0, 1, 0), -0.12), target);
  }

  /**
   * At a seed plot, she lets go of the seed she carried: over the plot (anywhere on it: it's a big
   * target, and it rolls into the hole), it goes in; anywhere else it goes back in her basket.
   */
  #letGoSeed(): void {
    const seed = this.#seedHeld;
    const finger = this.#finger;
    const index = this.#state?.plot ?? null;
    this.#seedHeld = null;
    if (seed === null || !finger || index === null || this.#carry === null) return;
    const at = this.#seedAt(finger, new THREE.Vector3());
    const middle = seedPlots(this.#data)[index];
    if (!at || !middle) return;
    const [w, d] = this.#data.ranch.plots.size;
    if (Math.abs(at.x - middle[0]) <= w / 2 && Math.abs(at.z - middle[1]) <= d / 2) {
      this.#input?.sow(seed);
    }
  }

  /** The finger the tray handed over moved. */
  drag(clientX: number, clientY: number): void {
    if (this.#finger) this.#finger = { x: clientX, y: clientY };
  }

  /** The finger the tray handed over let go (`feed`: not cancelled). */
  release(feed: boolean): void {
    if (feed) this.#letGo();
    this.#carry = null;
    this.#finger = null;
  }

  /** Whether she's carrying an apple out of the tray now. */
  get #carrying(): boolean {
    return this.#carry !== null && this.#heldApple !== null;
  }

  /**
   * She lets go in the care view: an apple she carried from the tray, drawn at the unicorn's mouth,
   * is fed to it (the rules say so; it goes the last of the way in), unless it declines: her own
   * unicorn when it's just had a treat, a wild one at the fence anything but its favourite. Then it
   * politely declines (a shake of its head, the same either way) and the apple goes back
   * to her basket, still in her hand. Let go anywhere else, it goes back there too.
   */
  #letGo(): void {
    // At a seed plot, it's a seed she's carrying (a mouse lets go over the canvas, a finger over
    // the tray's chip it came from: either way it's let go once).
    if (this.#mode === 'plant') {
      this.#letGoSeed();
      return;
    }
    const state = this.#state;
    const apple = this.#heldApple;
    const finger = this.#finger;
    const carrying = this.#carrying;
    // Where it's drawn now (it rides above her finger by how far she's carried it).
    const at = finger && carrying ? this.#appleAt(finger, new THREE.Vector3()) : null;
    this.#carry = null;
    const near = this.#near(state);
    if (this.#mode !== 'care' || !at || apple === null || !state || !near) return;
    const mouth = this.#mouth();
    if (!atMouth(point3(at), point3(mouth), this.#data)) return;
    const loved = loves(near.model.look, apple, this.#data, this.#looks.get(near.model.look));
    // At the fence, befriending isn't one treat at a time: three reds in a row befriend her.
    const declined = state.befriending ? !loved : declines(state);
    if (declined) near.model.decline();
    else {
      this.#fed = { at: mouth, loved };
      this.#treat.gulp(apple, at, mouth);
      this.#heldApple = null;
    }
    // The rules have the last word (they decline it too).
    this.#input?.feed();
  }

  /**
   * Where the apple she's carrying is: as far away as the unicorn's mouth (so what she sees over
   * its mouth is at its mouth), riding where things land above her fingertip (settings.aim) so her
   * finger never hides it or the mouth; it starts under her finger, where it came out of the row,
   * and rises there over the first `treat.riseShare` of that distance she drags.
   */
  #appleAt(finger: { x: number; y: number }, target: THREE.Vector3): THREE.Vector3 {
    const camera = this.#camera;
    const mouth = this.#mouth();
    const forward = camera.getWorldDirection(new THREE.Vector3());
    const depth = new THREE.Plane().setFromNormalAndCoplanarPoint(forward, mouth);
    const above = this.#landingPx('apple');
    const from = this.#carry ?? finger;
    const moved = Math.hypot(finger.x - from.x, finger.y - from.y);
    // (With the aim off it rides under her finger from the start.)
    const rise = above > 0 ? Math.min(1, moved / (above * this.#data.scene.treat.riseShare)) : 1;
    const ray = this.#handRay(finger.x, finger.y, above * rise);
    return ray.intersectPlane(depth, target) ?? ray.at(camera.position.distanceTo(mouth), target);
  }

  /**
   * How far above her finger (CSS px) a tool lands: the one shared distance, a share of the screen's
   * height times her setting (settings.aim; queue 43). No tool has a distance of its own.
   */
  #landingPx(tool: AimTool): number {
    return landingPx(tool, this.canvas.getBoundingClientRect().height, this.#settings, this.#data);
  }

  /** Her settings (queue 43): every tool lands where they say; the greenhouse's too. */
  set settings(settings: Settings) {
    this.#settings = settings;
    this.#greenhouse.settings = settings;
  }

  /**
   * With the aim off, where the ring goes (CSS px): under her finger while it's holding a tool
   * (the fork, the hose, an apple, a seed, the shovel, the brush or her hand, the can) and things
   * land there; null otherwise.
   */
  #ringAt(): [number, number] | null {
    if (!aimOff(this.#settings)) return null;
    if (this.#inGreenhouse) return this.#greenhouse.carryingAt;
    const finger = this.#finger;
    if (!finger || this.#turning) return null;
    const tools = ['care', 'water', 'hose', 'hay', 'plant'] as const;
    return tools.some((m) => m === this.#mode) ? [finger.x, finger.y] : null;
  }

  /** How far the apple she's carrying sits above her mitten's middle (m): in her fingertips. */
  get #appleAbove(): number {
    return this.#data.camera.hand.size * 0.55 + this.#data.scene.treat.apple * 0.3;
  }

  /**
   * Where to put a finger, carrying an apple well out of the row, for it to be at the unicorn's
   * mouth (CSS px), for the tests.
   */
  mouthFinger(): [number, number] {
    const [x, y] = this.#screenOfPoint(this.#mouth());
    return [x, y + this.#landingPx('apple')];
  }

  /**
   * For the tests: where to put a finger (CSS px) for her hand to be well inside the coat and the
   * mane of the unicorn she's with (null for one it can't reach), between `top` and `bottom` px
   * down the screen (clear of the buttons). Found the honest way, by aiming her hand all over the
   * screen at what's drawn: for each part, the spot farthest from anything else (the other part,
   * or off it), and how far that is (px). The unicorn never holds still up close (it breathes,
   * leans its head to her and shifts as it stands), so a spot only a puff from its mane can be on
   * its mane a moment later.
   */
  brushSpotsOnScreen(
    top: number,
    bottom: number,
  ): {
    coat: [number, number] | null;
    mane: [number, number] | null;
    clearPx: { coat: number; mane: number };
  } {
    const near = this.#near(this.#state);
    const samples: { at: [number, number]; part: BrushPart | null }[] = [];
    const rect = this.canvas.getBoundingClientRect();
    if (!near) return { coat: null, mane: null, clearPx: { coat: 0, mane: 0 } };
    const step = 12;
    for (let y = Math.max(rect.top, top); y <= Math.min(rect.bottom, bottom); y += step) {
      for (let x = rect.left + step / 2; x < rect.right; x += step) {
        this.#handRay(x, y);
        const hit = this.#raycaster.intersectObject(near.model.root, true)[0];
        const part = !hit ? null : hit.object.userData['hair'] === true ? 'mane' : 'coat';
        samples.push({ at: [x, y], part });
      }
    }
    // The spot of a part farthest from every spot that isn't it: deepest inside it.
    const deepest = (part: BrushPart): { at: [number, number] | null; clear: number } => {
      const others = samples.filter((s) => s.part !== part);
      let best: { at: [number, number] | null; clear: number } = { at: null, clear: 0 };
      for (const { at, part: p } of samples) {
        if (p !== part) continue;
        const clear = Math.min(...others.map((o) => Math.hypot(o.at[0] - at[0], o.at[1] - at[1])));
        if (clear > best.clear) best = { at, clear };
      }
      return best;
    };
    const coat = deepest('coat');
    const mane = deepest('mane');
    return { coat: coat.at, mane: mane.at, clearPx: { coat: coat.clear, mane: mane.clear } };
  }

  /** How far above her finger (CSS px) the hose's water lands: where everything lands. */
  get aimPx(): number {
    return this.#landingPx('hose');
  }

  /** How far above her finger (CSS px) her hand and the brush land on the unicorn, for the tests. */
  get handPx(): number {
    return this.#landingPx('brush');
  }

  /** A point on the screen (CSS px) in shares of its shorter side (so a swipe is the same on any phone). */
  #screenShare(clientX: number, clientY: number): Point {
    const rect = this.canvas.getBoundingClientRect();
    const size = Math.max(1, Math.min(rect.width, rect.height));
    return [(clientX - rect.left) / size, (clientY - rect.top) / size];
  }

  /** The tap she's at, if any: the trough's (the water view) or the orchard's (the hose view). */
  get #hoseTap(): HoseTap | null {
    const { spots } = this.#data.ranch;
    if (this.#mode === 'water') {
      return { spot: spots.trough, view: this.#data.camera.water, hose: this.#trough.hose };
    }
    if (this.#mode === 'hose') {
      return { spot: spots.tap, view: this.#data.camera.hose, hose: this.#tapHose };
    }
    return null;
  }

  /**
   * Where the hose lies put down: at set spots on the screen (across, as a phone held upright puts
   * them), as seen from its tap's view (where the camera ends up, so it doesn't slide as the camera
   * swoops in), on the grass.
   */
  #hoseRest(at: HoseTap): HoseRest {
    const { lies, sprays } = at.view.hose;
    const view = this.#restCamera;
    // (The lens the view ends up with, not where a swoop has it now.)
    const lens = this.#toLens;
    this.#aimLens(lens);
    const [width, height] = this.#size;
    view.fov = lens.fov;
    view.aspect = this.#camera.aspect;
    if (lens.right === 0 && lens.up === 0) view.clearViewOffset();
    else view.setViewOffset(width, height, -lens.right, lens.up, width, height);
    view.updateProjectionMatrix();
    const look = new THREE.Vector3();
    this.#tapView(at, view.position, look);
    view.lookAt(look);
    view.updateMatrixWorld();
    const grass = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
    const across = this.#data.scene.fit.horizontalDeg;
    const onGrass = ([x, y]: readonly [number, number]): THREE.Vector3 => {
      this.#raycaster.setFromCamera(
        new THREE.Vector2(acrossScreen(x, view, across), 1 - y * 2),
        view,
      );
      return this.#raycaster.ray.intersectPlane(grass, new THREE.Vector3()) ?? look.clone().setY(0);
    };
    return { at: onGrass(lies), sprays: onGrass(sprays) };
  }

  /** A tap's view's eye and where it looks, in the world (from the tap's own frame). */
  #tapView(at: HoseTap, eye: THREE.Vector3, look: THREE.Vector3): void {
    const { eye: e, look: l } = at.view;
    const [ex, ez] = spotPoint(at.spot, e[0], e[2]);
    const [lx, lz] = spotPoint(at.spot, l[0], l[2]);
    eye.set(ex, e[1], ez);
    look.set(lx, l[1], lz);
  }

  /** The valve wheel's middle on the screen (CSS px), at the tap she's at. */
  #wheelOnScreen(): { x: number; y: number } {
    const hose = this.#hoseTap?.hose ?? this.#trough.hose;
    const [x, y] = this.#screenOfPoint(hose.wheel(new THREE.Vector3()).at);
    return { x, y };
  }

  /**
   * How near the valve wheel's middle (CSS px) a finger has to land to turn it: `wheelGrab` times
   * the wheel's radius as drawn on this screen, at least `wheelLeastPx` (what you see is what
   * counts: a fixed px grab reached past a small wheel sideways onto the tree's roots beside it).
   */
  get wheelGrabPx(): number {
    const hose = this.#hoseTap?.hose ?? this.#trough.hose;
    const { at, radius } = hose.wheel(new THREE.Vector3());
    const right = new THREE.Vector3(1, 0, 0).applyQuaternion(this.#camera.quaternion);
    const [x0, y0] = this.#screenOfPoint(at);
    const [x1, y1] = this.#screenOfPoint(at.clone().addScaledVector(right, radius));
    const { wheelGrab, wheelLeastPx } = this.#data.camera.hand;
    return Math.max(wheelLeastPx, Math.hypot(x1 - x0, y1 - y0) * wheelGrab);
  }

  /** Where a point in the world is on the screen, in CSS pixels. */
  #screenOfPoint(at: THREE.Vector3): [number, number] {
    const rect = this.canvas.getBoundingClientRect();
    const p = at.clone().project(this.#camera);
    return [rect.left + ((p.x + 1) / 2) * rect.width, rect.top + ((1 - p.y) / 2) * rect.height];
  }

  /** The trough's opening's middle on the screen (CSS px), for the end-to-end tests. */
  /** A point in the trough's own frame (m: x along it, y up, z out its front) on the screen. */
  troughPointOnScreen(x: number, y: number, z: number): [number, number] {
    this.#trough.group.updateMatrixWorld();
    return this.#screenOfPoint(this.#trough.group.localToWorld(new THREE.Vector3(x, y, z)));
  }

  troughOnScreen(): [number, number] {
    const [x, z] = this.#data.ranch.spots.trough.at;
    return this.#screenOfPoint(new THREE.Vector3(x, this.#trough.surface(1), z));
  }

  /**
   * The tip of the unicorn's muzzle in the trough's own frame (m: x along it, y up, z out its front)
   * and how far under the water's surface it is (m; below zero, it's above it), for the end-to-end
   * tests.
   */
  noseInTrough(level: number, index = 0): { at: [number, number, number]; under: number } {
    const figure = this.#figure(this.#state?.unicorns[index]?.look);
    const nose = figure ? figure.model.nosePosition(new THREE.Vector3()) : new THREE.Vector3();
    const under = this.#trough.surface(level) - nose.y;
    this.#trough.group.updateMatrixWorld();
    const at = this.#trough.group.worldToLocal(nose);
    return { at: [at.x, at.y, at.z], under };
  }

  /**
   * Where the hose's water lands now (in the world), and whether it went into the trough, for the
   * end-to-end tests.
   */
  landing(): { at: [number, number, number]; into: boolean } {
    // In her hand, where she aims (honestly, as she picks it up); put down, where it lands now.
    const at = this.#holding ? this.#aim : (this.#hoseTap?.hose ?? this.#trough.hose).lands;
    return { at: [at.x, at.y, at.z], into: this.#holding && this.#aimIn };
  }

  /** Whether the camera's up close, at her eyes (caring, watering, hosing, haying or picking). */
  get #close(): boolean {
    return (
      this.#mode === 'care' ||
      this.#mode === 'water' ||
      this.#mode === 'hose' ||
      this.#mode === 'hay' ||
      this.#mode === 'tree' ||
      this.#mode === 'plant'
    );
  }

  /** The tree she's picking (the red one, or a grown one in a seed plot). */
  get #picked(): TreeView {
    const index = this.#state?.plot ?? null;
    return (index === null ? null : this.#plotTrees[index]) ?? this.#tree;
  }

  /** Where the tree she's picking stands (x, z). */
  get #pickedAt(): Point {
    const index = this.#state?.plot ?? null;
    return (index === null ? null : seedPlots(this.#data)[index]) ?? this.#data.ranch.spots.tree.at;
  }

  /**
   * The tree grown from a seed in a plot, in its seed's colour (made when one's sown there: its
   * trunk and leaves the red tree's, set in its crown).
   */
  #plotTree(index: number, seed: string): TreeView {
    const had = this.#plotTrees[index];
    if (had) return had;
    const at = seedPlots(this.#data)[index] ?? this.#data.ranch.spots.tree.at;
    const tree = new TreeView(this.#data, this.#materials, this.#appleCrates, { at, apple: seed });
    for (const mesh of appleTree(this.#data.ranch.spots.tree).merge(this.#materials)) {
      tree.crown.add(mesh);
    }
    tree.crown.userData['plot'] = index;
    this.#plotTrees[index] = tree;
    this.#scene.add(...tree.objects);
    return tree;
  }

  /**
   * Where a seed plot is on the screen (CSS px), for the tests: its middle, or (`corner` -1 or 1
   * each way, as shares) toward a corner of its square: (0.9, 0.9) is near its front right corner;
   * `up` m above the ground.
   */
  plotOnScreen(index: number, cornerX = 0, cornerZ = 0, up = 0.05): [number, number] {
    const [x, z] = seedPlots(this.#data)[index] ?? [0, 0];
    const [w, d] = this.#data.ranch.plots.size;
    return this.#screenOfPoint(new THREE.Vector3(x + (cornerX * w) / 2, up, z + (cornerZ * d) / 2));
  }

  /** What a tap at this point on the screen (CSS px) would land on, for the tests. */
  tapOnScreen(clientX: number, clientY: number): Tap | null {
    return this.#hit(clientX, clientY);
  }

  /** Where to put a finger carrying a seed for it to be over the hole (CSS px), for the tests. */
  holeFinger(index: number): [number, number] {
    const [x, z] = seedPlots(this.#data)[index] ?? [0, 0];
    const [sx, sy] = this.#screenOfPoint(new THREE.Vector3(x, 0.12, z));
    return [sx, sy + this.#landingPx('treeSeed')];
  }

  /**
   * Where to put a finger for her shovel's tip (or her hand) to be on a seed plot's soil at (x, z)
   * from its middle (m), for the tests: the hole's middle by default.
   */
  workFinger(index: number, x = 0, z = 0): [number, number] {
    const [px, pz] = seedPlots(this.#data)[index] ?? [0, 0];
    const top = this.#data.scene.plot.soil.top;
    const [sx, sy] = this.#screenOfPoint(new THREE.Vector3(px + x, top, pz + z));
    return [sx, sy + this.#landingPx('shovel')];
  }

  /** Where heap `heap` round a seed plot's hole is now (m from the plot's middle), for the tests. */
  heapSpot(index: number, heap: number): [number, number] {
    const spot = this.#plots[index]?.heapSpot(heap, { x: 0, z: 0 });
    return spot ? [spot.x, spot.z] : [0, 0];
  }

  /** Where to put a finger to aim the orchard's hose at a seed plot's soil (CSS px), for tests. */
  plotWaterFinger(index: number): [number, number] {
    const [x, z] = seedPlots(this.#data)[index] ?? [0, 0];
    const [sx, sy] = this.#screenOfPoint(
      new THREE.Vector3(x, 0, z + this.#data.planting.roots * 0.4),
    );
    return [sx, sy + this.aimPx];
  }

  /**
   * A tap at the apple tree: within `tree.tapPx` of a ripe apple on the screen (the nearest, if
   * more than one), she picks it (the rules say if she can). A finger's reach, not the apple's own
   * size: it's a small target for a small finger.
   */
  #pickAt(clientX: number, clientY: number): void {
    let best: { index: number; px: number } | null = null;
    for (const apple of this.#picked.apples) {
      const [x, y] = this.#screenOfPoint(apple.getWorldPosition(new THREE.Vector3()));
      const px = Math.hypot(x - clientX, y - clientY);
      const index = apple.userData['apple'] as number;
      if (px <= this.#data.scene.tree.tapPx && (!best || px < best.px)) best = { index, px };
    }
    if (!best) return;
    this.#tapped = best.index;
    this.#input?.pick();
  }

  /** Where an apple on the tree is on the screen (CSS px), for the end-to-end tests. */
  appleOnScreen(index: number): [number, number] {
    return this.#screenOfPoint(this.#picked.slot(index, new THREE.Vector3()));
  }

  /** Where the apple tree's canopy's middle is on the screen (CSS px), for the end-to-end tests. */
  treeOnScreen(): [number, number] {
    const { canopy } = this.#data.ranch.spots.tree;
    const at = this.#pickedAt;
    return this.#screenOfPoint(new THREE.Vector3(at[0], canopy.at, at[1]));
  }

  /** Where to put a finger to aim the hose at the apple tree's roots (CSS px), for the tests. */
  rootsFinger(): [number, number] {
    const [x, z] = this.#data.ranch.spots.tree.at;
    const roots = this.#data.ranch.spots.tree.roots * 0.6;
    const [sx, sy] = this.#screenOfPoint(new THREE.Vector3(x, 0, z + roots));
    return [sx, sy + this.aimPx];
  }

  /**
   * At the manger, with her finger down: she points where a forkful would land (where everything
   * lands above her finger, settings.aim), and her fork's tines are `fork.carry` m straight up from there (so a
   * forkful drops straight down onto where she pointed, and neither it nor its shadow is under her
   * finger); its handle runs back toward her, her hand on it. Over the pile, it scoops a forkful.
   */
  #aimFork(finger: { x: number; y: number } | null): void {
    if (!finger) return;
    const camera = this.#camera;
    const { fork } = this.#data.camera.hay;
    const ray = this.#handRay(finger.x, finger.y, this.#forkUpPx);
    const at = ray.intersectPlane(
      new THREE.Plane(new THREE.Vector3(0, 1, 0), 0),
      new THREE.Vector3(),
    );
    if (at) this.#tines.copy(at).setY(fork.carry);
    // Its handle back toward where her hand holds things low in her view.
    const hold = camera.localToWorld(new THREE.Vector3(...this.#data.camera.hand.hold));
    const back = hold.sub(this.#tines).normalize();
    const handAt = this.#tines.clone().addScaledVector(back, fork.length * 0.9);
    const along = back.clone().negate();
    const toHer = camera.position.clone().sub(handAt);
    const out = toHer.addScaledVector(along, -toHer.dot(along)).normalize();
    this.#hand.place(handAt, out, along, false);
    this.#forkAt.compose(
      handAt,
      new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), along),
      new THREE.Vector3(1, 1, 1),
    );
    // Over the pile, with an empty fork in her hand: she scoops a forkful.
    const [px, pz] = pilePoint(this.#data);
    const overPile =
      Math.hypot(this.#tines.x - px, this.#tines.z - pz) <= this.#data.ranch.spots.feed.pile.radius;
    if (!this.#loaded && this.#hay.inHand && overPile) {
      this.#loaded = true;
      this.#hay.scoop(this.#tines);
    }
  }

  /**
   * She lets go at the manger: a forkful she's carrying drops from her tines into the manger (onto
   * the hay) if it counts as in, else straight down onto the grass. The rules hear where it lands
   * when it gets there (see #haying): what you see is what counts.
   */
  #dropForkful(): void {
    if (!this.#loaded || !this.#state) return;
    this.#loaded = false;
    const { from, to, into } = this.#forkfulLanding();
    this.#hay.drop(from, to, into);
  }

  /**
   * Where the forkful on her fork is, how high the grass (or the pile) is under it, and where it
   * would land: on the hay in the manger (`into`: see mangerLanding), or straight down.
   */
  #forkfulLanding(): { from: THREE.Vector3; ground: number; to: THREE.Vector3; into: boolean } {
    const { length } = this.#data.camera.hay.fork;
    this.#hay.forkGroup.updateMatrixWorld();
    const from = this.#hay.forkGroup.localToWorld(new THREE.Vector3(0, length * 0.9, 0.04));
    const { pile } = this.#data.ranch.spots.feed;
    const [px, pz] = pilePoint(this.#data);
    const onPile = Math.hypot(from.x - px, from.z - pz) <= pile.radius * 0.8;
    const ground = onPile ? pile.height * 0.85 : 0;
    const landing = mangerLanding([from.x, from.z], this.#data);
    if (!landing) return { from, ground, to: from.clone().setY(ground), into: false };
    const to = new THREE.Vector3(landing[0], 0, landing[1]);
    return { from, ground, to: to.setY(this.#hay.hayTopAt(to)), into: true };
  }

  /**
   * At the manger, her fork: in her hand while her finger's down, standing in the pile otherwise;
   * forkfuls fall and land, and those that land are handed to the rules (which fill the manger
   * when one lands in it). Test hook: <body>'s data-fork ("hand" or "pile") and data-load (there
   * while a forkful's on the fork) change the frame they do.
   */
  #haying(dtS: number): void {
    const landed = this.#hay.update(dtS, this.#camera);
    for (const { at } of landed) this.#input?.toss([at.x, at.z]);
    // The guides' cue (queue 39): the manger to tap (walking round) or drop a forkful in, the pile
    // to scoop from.
    const guide = this.#state ? guideCue(this.#state, this.#data) : null;
    const inHay = this.#mode === 'hay';
    const out = this.#mode === 'follow';
    const hayCue =
      guide?.on === 'manger' && (inHay || out)
        ? ('manger' as const)
        : guide?.on === 'pile' && inHay
          ? ('pile' as const)
          : null;
    if (!inHay) {
      this.#hay.putAway();
      this.#hay.cue(hayCue, guide?.strength ?? 1, dtS);
      return;
    }
    const holding = this.#finger !== null;
    this.#hay.hold(holding ? this.#forkAt : null, this.#loaded, dtS);
    // Carrying a forkful: its shadow where it would land, and the rim glowing while it'd go in.
    if (this.#loaded && this.#hay.inHand && this.#state) {
      const { from, ground, to, into } = this.#forkfulLanding();
      // No glow once it's full: another forkful can't go in (the shadow still shows where it'd land).
      this.#hay.aim(from, ground, into ? to : null, into && this.#state.manger < 1, dtS);
    } else this.#hay.aim(null, 0, null, false, dtS);
    this.#hay.cue(hayCue, guide?.strength ?? 1, dtS);
    const tags = document.body.dataset;
    const where = this.#hay.inHand ? 'hand' : 'pile';
    if (tags['fork'] !== where) tags['fork'] = where;
    if (this.#loaded && tags['load'] === undefined) tags['load'] = '';
    if (!this.#loaded && tags['load'] !== undefined) delete tags['load'];
  }

  /**
   * Where to put a finger to hold the fork's tines over a point on the ranch (in the manger's own
   * frame, m), for the end-to-end tests.
   */
  forkFinger(x: number, z: number): [number, number] {
    const [wx, wz] = mangerPoint(x, z, this.#data);
    const [sx, sy] = this.#screenOfPoint(new THREE.Vector3(wx, 0, wz));
    return [sx, sy + this.#forkUpPx];
  }

  /** How far above her finger (CSS px) she points the fork: where everything lands. */
  get #forkUpPx(): number {
    return this.#landingPx('fork');
  }

  /** Whether she's holding the hose now (her finger's down at a tap, not on the wheel). */
  get #holding(): boolean {
    return this.#hoseTap !== null && this.#finger !== null && !this.#turning;
  }

  /** The valve wheel's middle on the screen (CSS px), for the end-to-end tests. */
  wheelOnScreen(): [number, number] {
    const { x, y } = this.#wheelOnScreen();
    return [x, y];
  }

  /**
   * The ray from the camera through the point her hand is at for a finger here: where things land
   * above it (her hand and the brush, by default).
   */
  #handRay(clientX: number, clientY: number, liftPx = this.#landingPx('brush')): THREE.Ray {
    const rect = this.canvas.getBoundingClientRect();
    const y = clientY - liftPx;
    const ndc = new THREE.Vector2(
      ((clientX - rect.left) / rect.width) * 2 - 1,
      -((y - rect.top) / rect.height) * 2 + 1,
    );
    this.#raycaster.setFromCamera(ndc, this.#camera);
    return this.#raycaster.ray;
  }

  /**
   * Puts her hand where the finger is: lying on the unicorn's coat (its back to her, fingers up the
   * screen), or, off the unicorn, floating as far away, facing her; with no finger down, waiting
   * low in her view. Notes whether it's on the unicorn and where it touched (hearts pop there).
   */
  #aimHand(state: GameState): void {
    const camera = this.#camera;
    const up = new THREE.Vector3(0, 1, 0).applyQuaternion(camera.quaternion);
    const finger = this.#finger;
    this.#onUnicorn = false;
    if (this.#mode !== 'plant') this.#seedMesh.visible = false;
    const at = this.#hoseTap;
    if (at) {
      this.#aimWater(state, at, finger, up);
      return;
    }
    if (this.#mode === 'plant') {
      this.#aimPlanting(state, finger, up);
      return;
    }
    if (this.#mode === 'hay') {
      this.#aimFork(finger);
      return;
    }
    if (this.#carrying && finger) {
      // Carrying an apple from the tray: she holds it out in her fingertips, above her finger.
      const at = this.#appleAt(finger, this.#applePoint);
      const toHer = camera.position.clone().sub(at).normalize();
      const hand = at
        .clone()
        .addScaledVector(up, -this.#appleAbove)
        .addScaledVector(toHer, -this.#data.scene.treat.apple * 0.3);
      // Snapped there, not eased: the apple goes exactly where her finger does.
      this.#hand.jump();
      this.#hand.place(hand, toHer, up, false);
      return;
    }
    if (!finger) {
      const at = camera.localToWorld(new THREE.Vector3(...this.#data.camera.hand.rest));
      this.#hand.place(at, camera.position.clone().sub(at), up, false);
      return;
    }
    const ray = this.#handRay(finger.x, finger.y).clone();
    const near = this.#near(state);
    const hit = near ? this.#raycaster.intersectObject(near.model.root, true)[0] : undefined;
    if (!hit?.face || !near) {
      const at = ray.at(this.#reach, new THREE.Vector3());
      this.#hand.place(at, ray.direction.clone().negate(), up, false);
      return;
    }
    // For brushing's wisps of hair: its mane or its coat, and how far along its run of colours
    // (its own forelock is its forehead's).
    const part = hit.object.userData['hair'] === true ? 'mane' : 'coat';
    const share: unknown = hit.object.userData['hairShare'];
    this.#touchedHair = { part, share: typeof share === 'number' ? share : 0 };
    // The face's normal, in the world, turned toward her (and partway more, so the back of her
    // hand shows).
    const out = hit.face.normal.clone().transformDirection(hit.object.matrixWorld);
    if (out.dot(ray.direction) > 0) out.negate();
    out.lerp(ray.direction.clone().negate(), this.#data.camera.hand.faceHer).normalize();
    this.#onUnicorn = true;
    this.#reach = hit.distance;
    this.#touched.copy(hit.point);
    this.#hand.place(hit.point, out, up, true);
  }

  /**
   * At a tap. Turning the wheel, her hand grips its rim where the finger is. Otherwise, with her
   * finger down, she holds the hose low in her view, pointing it where the water lands: where the
   * finger points (well above it): at the trough, into it where it points into its opening (the
   * water's under that); or on the grass. Letting go, she puts it down (her hand's hidden then).
   */
  #aimWater(
    state: GameState,
    tap: HoseTap,
    finger: { x: number; y: number } | null,
    up: THREE.Vector3,
  ): void {
    const camera = this.#camera;
    const toHer = (at: THREE.Vector3): THREE.Vector3 => camera.position.clone().sub(at);
    if (this.#turning && finger) {
      const wheel = tap.hose.wheel(new THREE.Vector3());
      const centre = this.#wheelOnScreen();
      const right = new THREE.Vector3(1, 0, 0).applyQuaternion(camera.quaternion);
      const along = right
        .multiplyScalar(finger.x - centre.x)
        .addScaledVector(up, centre.y - finger.y)
        .normalize();
      const at = wheel.at.addScaledVector(along, wheel.radius);
      this.#hand.place(at, toHer(at), up, true);
      return;
    }
    if (!finger) return;
    // What you see is what counts: the water goes where she points, where everything lands above
    // her finger (settings.aim) (as a real hose's lands well ahead of the hand). The first thing the
    // line from her eye through that point meets is where it lands: into the
    // trough's opening (its floor or the inside of its walls), in the trough; on its walls, rim,
    // post or hose, it splashes there; past it all, on the grass.
    const ray = this.#handRay(finger.x, finger.y, this.aimPx);
    // At the trough, the trough; in the orchard, the apple tree (its trunk, leaves and apples) and
    // the tap's post: the water splashes there.
    const trough = this.#mode === 'water';
    const grown = this.#plotTrees.flatMap((tree) => (tree?.group.visible ? [tree.crown] : []));
    const targets = (
      trough ? [this.#troughSpot] : [this.#tree.crown, ...grown, this.#tapSpot]
    ).filter((g) => g !== undefined);
    const first = this.#raycaster.intersectObjects(targets, true)[0];
    const splash = first !== undefined && !trough;
    const hit = splash ? undefined : first;
    const onGround = ray.intersectPlane(
      new THREE.Plane(new THREE.Vector3(0, 1, 0), 0),
      new THREE.Vector3(),
    );
    if (splash) {
      this.#aim.copy(first.point);
      this.#aimIn = false;
    } else if (hit) {
      const p: Point = [hit.point.x, hit.point.z];
      // Inside it is between its floor and its rim, within its walls (its feet are below).
      const { rim, floor } = this.#trough;
      if (hit.point.y < rim - 0.01 && hit.point.y > floor - 0.01 && inTrough(p, this.#data, 0)) {
        // In: where the line meets the water if it does in there, else below where it went in.
        const onWater = ray.intersectPlane(
          new THREE.Plane(new THREE.Vector3(0, 1, 0), -this.#trough.surface(state.trough)),
          new THREE.Vector3(),
        );
        const water: Point | null = onWater ? [onWater.x, onWater.z] : null;
        const [x, z] = intoTrough(water && inTrough(water, this.#data, 0) ? water : p, this.#data);
        this.#aim.set(x, 0, z);
        this.#aimIn = true;
      } else {
        this.#aim.copy(hit.point);
        this.#aimIn = false;
      }
    } else if (onGround) {
      // On the grass (even the grass under the trough, through the gap below it: not in it).
      this.#aim.copy(onGround);
      this.#aimIn = false;
    }
    // Landing in the trough, it lands on the water, as high as it is now.
    if (this.#aimIn) {
      this.#aim.y = this.#trough.surface(state.trough);
    }
    const at = camera.localToWorld(new THREE.Vector3(...this.#data.camera.hand.hold));
    // The back of her hand to her, the nozzle pointing (on the screen) toward where it lands.
    this.#hand.place(at, toHer(at), this.#aim.clone().sub(at), false);
  }

  /**
   * At a tap, its hose: in her hand while her finger's down (not on the wheel), put down on the
   * grass otherwise, its water going where it points while the valve is open, handed to the rules
   * (at the trough, which fill it when it lands in it; in the orchard, which water the tree when it
   * lands on its roots). Elsewhere, put away.
   */
  #watering(state: GameState, dtS: number): void {
    const at = this.#hoseTap;
    for (const hose of [this.#trough.hose, this.#tapHose]) {
      if (hose !== at?.hose) hose.hose(null, dtS, this.#camera);
    }
    const trough = at !== null && this.#mode === 'water';
    const orchard = at !== null && this.#mode === 'hose';
    // A place's guide (queue 40) may cue her tree (to go to), its roots (to water), a seed plot or
    // the tap.
    const guide = guideCue(state, this.#data);
    const strength = guide?.strength ?? 1;
    const treeCued =
      (guide?.on === 'tree' && this.#mode === 'follow') ||
      (guide?.on === 'roots' && this.#mode === 'hose');
    const plotCued = guide?.on === 'plot' ? guide.plot : null;
    this.#tapRing.show(guide?.on === 'tap', dtS, strength);
    // (On the ranch, the opening's cue may be on it: fill me.)
    const cued = this.#cue?.on === 'trough' && this.#mode === 'follow';
    if (!trough) this.#trough.glow(cued, dtS, this.#cue?.strength);
    if (!orchard) {
      this.#tree.glow(treeCued, dtS, strength);
      this.#treeGlowing = false;
      this.#glowPlot(null, dtS, plotCued, strength);
    }
    if (!at) return;
    const { hose } = at;
    const grip = this.#holding ? this.#hand.grip(new THREE.Matrix4()) : null;
    hose.hose(
      { grip, rest: this.#hoseRest(at), aim: this.#aim, flow: state.valve },
      dtS,
      this.#camera,
    );
    const where = hose.inHand ? 'hand' : 'grass';
    if (document.body.dataset['hose'] !== where) document.body.dataset['hose'] = where;
    const lands = hose.lands;
    const aimed = this.#holding && hose.inHand;
    if (trough) {
      // Only water that went in through the opening, from the hose all the way up in her hand, can
      // fill it (the rules check it's in there).
      const into = aimed && this.#aimIn;
      if (state.valve > 0) this.#input?.pour(into ? [lands.x, lands.z] : null, dtS);
      // Filling: the rim glows, and stops once it's full.
      this.#trough.glow(into && state.valve > 0 && state.trough < 1, dtS);
      return;
    }
    // On the apple tree's roots, from the hose all the way up in her hand: it waters them, and the
    // soil glows while it needs it.
    const landed: Point = [lands.x, lands.z];
    const onTreeRoots = aimed && onRoots(landed, this.#data);
    if (state.valve > 0 && aimed) this.#input?.waterTree(landed, dtS);
    this.#treeGlowing = onTreeRoots && state.valve > 0 && treeThirsty(state.tree);
    this.#tree.glow(this.#treeGlowing || treeCued, dtS, this.#treeGlowing ? 1 : strength);
    // A seed plot's soil (or its grown tree's roots) glows while the hose waters it.
    const plot = state.plots.findIndex(
      (p, i) => aimed && state.valve > 0 && plotThirsty(p) && onPlot(landed, i, this.#data),
    );
    this.#glowPlot(plot < 0 ? null : plot, dtS, plotCued, strength);
  }

  /**
   * The seed plot whose soil glows (a planted seed's, or a grown tree's roots), or none; and one a
   * guide cues (queue 40), at its strength.
   */
  #glowPlot(index: number | null, dtS: number, cued: number | null = null, strength = 1): void {
    this.#plotGlowing = index;
    for (const [i, plot] of this.#plots.entries()) {
      const tree = this.#plotTrees[i];
      const grown = this.#state?.plots[i]?.stage === 'tree';
      const watered = i === index && !grown;
      plot.glow(watered || i === cued, dtS, watered ? 1 : strength);
      tree?.glow(i === index && grown, dtS);
    }
  }

  /**
   * The seed plots as the rules say: each plot's soil (its hole, the dirt round it, the mound),
   * seed and growing (its tree, once one's sown there, sized to how far it's grown); clods fly off
   * her blade as she digs and tumble in ahead of her hand as she pushes. The tree she's picking
   * hears which apple she tapped or shook loose. Test hooks: <body>'s data-plot-<n> is each seed
   * plot's stage ("bare", "digging", "dug", "sown", "planted", or a grown "tree"), data-plot-<n>-look
   * how it looks growing ("sprout", "sapling", "tree"), data-marked the plots showing a seed
   * picture; and for the plot she's planting, data-dug how far its hole's dug and data-heaps how
   * much dirt is round it (in heaps), each to two places, data-clods how many clods are out and
   * data-flicks how many times clods have flown.
   */
  #showPlots(state: GameState, dtS: number): void {
    const seed = Object.keys(state.seeds).find((s) => (state.seeds[s] ?? 0) > 0) ?? null;
    const tags = document.body.dataset;
    const marked: number[] = [];
    let clods = 0;
    let flicks = 0;
    for (const [index, view] of this.#plots.entries()) {
      const plot = state.plots[index];
      if (!plot) continue;
      const here = state.planting && state.plot === index;
      view.tool(here ? this.#work : null);
      const size = view.show({ plot, seed, here }, dtS);
      if (view.marked) marked.push(index);
      clods += view.flying;
      flicks += view.throws;
      // Its tree, once a seed's in: growing up, then grown, picked like the red one.
      const planted = 'seed' in plot && plot.stage !== 'sown' ? plot.seed : null;
      const tree = planted === null ? this.#plotTrees[index] : this.#plotTree(index, planted);
      if (!tree) continue;
      tree.young(size);
      const picking = state.picking && state.plot === index;
      const grown = plot.stage === 'tree' ? plot.tree : null;
      tree.show(
        {
          water: grown?.water ?? 0,
          stage: grown ? treeStage(grown, this.#data) : { kind: 'bare' },
          thirsty: grown ? treeThirsty(grown) : false,
          basket: state.basket[planted ?? ''] ?? 0,
          picked: picking ? this.#tapped : null,
          knocked: picking && this.#knocked,
        },
        dtS,
      );
      tree.update(dtS, this.#camera);
      const look =
        plot.stage === 'planted' && plot.water >= 1 ? growthLook(plot, this.#data) : null;
      tag(`data-plot-${String(index)}-look`, look);
    }
    for (const [index, plot] of state.plots.entries()) {
      tag(`data-plot-${String(index)}`, plot.stage);
    }
    const plot = state.planting && state.plot !== null ? state.plots[state.plot] : undefined;
    const dug = !plot
      ? null
      : plot.stage === 'bare'
        ? 0
        : plot.stage === 'digging'
          ? plot.dug
          : plot.stage === 'tree'
            ? null
            : 1;
    const heaps =
      !plot || plot.stage === 'bare'
        ? null
        : plot.stage === 'digging'
          ? plot.dug * this.#data.planting.cover.sectors
          : plot.stage === 'dug'
            ? this.#data.planting.cover.sectors
            : plot.stage === 'sown'
              ? total(plot.heaps)
              : 0;
    tag('data-dug', dug === null ? null : dug.toFixed(2));
    tag('data-heaps', heaps === null ? null : heaps.toFixed(2));
    const marks = marked.join(' ');
    if (tags['marked'] !== marks) tags['marked'] = marks;
    if (tags['clods'] !== String(clods)) tags['clods'] = String(clods);
    if (tags['flicks'] !== String(flicks)) tags['flicks'] = String(flicks);
    if (state.picking && tags['pickingColour'] !== pickingColour(state, this.#data)) {
      tags['pickingColour'] = pickingColour(state, this.#data);
    }
  }

  /**
   * At a seed plot, where she's pointing on its soil (m from its middle), the shovel's tip (or her
   * hand) where things land above her finger (settings.aim) so her finger never hides it; null off the
   * soil's plane (pointing at the sky).
   */
  #workAt(clientX: number, clientY: number): { x: number; z: number } | null {
    const middle = seedPlots(this.#data)[this.#state?.plot ?? 0];
    if (!middle) return null;
    const ray = this.#handRay(clientX, clientY, this.#landingPx('shovel'));
    this.#soilPlane.constant = -this.#data.scene.plot.soil.top;
    const at = ray.intersectPlane(this.#soilPlane, this.#workPoint);
    return at ? { x: at.x - middle[0], z: at.z - middle[1] } : null;
  }

  /**
   * At a seed plot, her finger moved: where she's working moves with it, and the rules hear it
   * (with the shovel, the blade through the soil digs; over a sown seed, her hand pushes dirt).
   */
  #working(clientX: number, clientY: number, input: Input): void {
    const from = this.#work;
    const to = this.#workAt(clientX, clientY);
    if (!from || !to) {
      this.#work = to;
      return;
    }
    const state = this.#state;
    const plot = this.#plantingPlot();
    const shovel = state?.held.kind === 'shovel';
    if (shovel && (plot?.stage === 'bare' || plot?.stage === 'digging')) {
      input.dig(from, to);
      // Toward her (down the screen) within reach of the hole: her blade's in the soil, digging.
      const { reach } = this.#data.planting.dig;
      if (to.z > from.z && Math.hypot(to.x, to.z) <= reach) this.#dragS = 0;
    }
    if (plot?.stage === 'sown') input.cover(from, to);
    this.#work = to;
  }

  /**
   * At a seed plot, her hand, reaching from her shoulder (just below and to the right of her eyes,
   * the camera) so her arm comes in from the bottom of the screen and bends toward her hand
   * wherever it is (Brandon's Dec 9 playtest: it was stuck sideways in one track). With the shovel
   * (from the tray), she holds it in her fist as she holds the brush, straight on from her arm, its
   * blade's tip where she points (a little above her finger), following it anywhere over the plot
   * every frame: dragged toward her through the soil it bites in and tips down, digging, and lifts
   * out as she stops; with no finger down she holds it ready over the front of the plot. Over a sown
   * seed, her bare hand lies flat on the soil where she points, her arm back to her shoulder,
   * pulling the dirt in. Carrying a seed from the tray, she holds it in her fingertips, above her
   * finger. Her hand goes exactly where she points (not eased after it: that read as slow).
   */
  #aimPlanting(state: GameState, finger: { x: number; y: number } | null, up: THREE.Vector3): void {
    const camera = this.#camera;
    const plot = state.plot === null ? undefined : state.plots[state.plot];
    const view = state.plot === null ? undefined : this.#plots[state.plot];
    const middle = seedPlots(this.#data)[state.plot ?? 0] ?? [0, 0];
    const config = this.#data.scene.plot.shovel;
    this.#seedMesh.visible = false;
    if (this.#seedHeld !== null && finger && this.#carry) {
      this.#hand.hold(null);
      this.#hand.tilt(this.#data.camera.hand.tilt);
      const at = this.#seedAt(finger, this.#seedMesh.position);
      const colour = this.#data.apples[this.#seedHeld]?.colour;
      if (colour) {
        const material = this.#seedMesh.material as THREE.MeshToonMaterial;
        material.color.setHex(this.#materials.colour(colour));
      }
      this.#seedMesh.visible = at !== null;
      const toHer = this.#aimOut.copy(camera.position).sub(this.#seedMesh.position).normalize();
      const hand = this.#aimAt
        .copy(this.#seedMesh.position)
        .addScaledVector(up, -this.#data.camera.hand.size * 1.1);
      this.#hand.jump();
      this.#hand.place(hand, toHer, up, false);
      return;
    }
    const digging = plot?.stage === 'bare' || plot?.stage === 'digging';
    const shovel = digging && state.held.kind === 'shovel';
    this.#hand.hold(shovel ? 'shovel' : null);
    const work = finger ? this.#work : null;
    if (!view || (!shovel && !work)) return;
    const shoulder = camera.localToWorld(this.#aimShoulder.set(...config.shoulder));
    if (shovel) {
      // Its blade bites in while she drags it, and lifts out when she stops.
      const biting = work && this.#dragS < 0.12 ? 1 : 0;
      this.#digging += (biting - this.#digging) * (1 - Math.exp(-this.#frameS * 18));
      // With no finger down, held ready over the front of the plot, to the right of the hole.
      const { hole } = this.#data.scene.plot;
      const x = work ? work.x : hole.radius * 1.3;
      const z = work ? work.z : hole.radius * 0.5;
      const ground = view.soilAt(x, z);
      const tip = this.#aimAt.set(
        middle[0] + x,
        ground + 0.015 - config.bite * this.#digging,
        middle[1] + z,
      );
      // Pointing on from her shoulder (seen from above), tipped down into the soil a little, more as
      // it digs: held low, so its handle and her hand show beside the blade, not behind it (from
      // her eyes, a shovel pointing down from her shoulder hid behind her own hand). The back of
      // her hand up, her sleeve rising back toward her shoulder.
      const [rest, dig] = config.pitchDeg;
      const pitch = THREE.MathUtils.degToRad(rest + (dig - rest) * this.#digging);
      const fingers = this.#aimFingers.copy(tip).sub(shoulder).setY(0).normalize();
      fingers.multiplyScalar(Math.cos(pitch)).addScaledVector(this.#worldUp, -Math.sin(pitch));
      const out = this.#aimOut.copy(this.#worldUp).addScaledVector(fingers, -fingers.y).normalize();
      this.#hand.tilt(config.sleeveTilt);
      this.#hand.jump();
      this.#hand.place(tip, out, fingers, false);
      return;
    }
    if (!work) return;
    // Her open hand flat on the soil, her arm back up to her shoulder: pulling the dirt in over a
    // sown seed, or just there (before she's taken the shovel, nothing happens).
    const flat = this.#aimAt.set(
      middle[0] + work.x,
      view.soilAt(work.x, work.z) + 0.01,
      middle[1] + work.z,
    );
    const fingers = this.#aimFingers.copy(flat).sub(shoulder).setY(0);
    const across = fingers.length();
    fingers.normalize();
    this.#hand.tilt(across > 1e-3 ? (shoulder.y - flat.y) / across : 1);
    this.#hand.jump();
    this.#hand.place(flat, this.#worldUp, fingers, plot?.stage === 'sown');
  }

  /**
   * What's under a point on the screen: a unicorn, a spot (any part of it), or the grass; inside
   * the stable, one of her unicorns or the mirror (or nothing).
   */
  #hit(clientX: number, clientY: number): Tap | null {
    // In the greenhouse her finger works what's there (see GreenhouseRoom): no taps.
    if (this.#inGreenhouse) return null;
    const rect = this.canvas.getBoundingClientRect();
    const ndc = new THREE.Vector2(
      ((clientX - rect.left) / rect.width) * 2 - 1,
      -((clientY - rect.top) / rect.height) * 2 + 1,
    );
    this.#raycaster.setFromCamera(ndc, this.#camera);
    if (this.#inside) return this.#hitInside();
    if (this.#mode === 'wedding') return this.#hitWedding(clientX, clientY);
    if (this.#atHome) return this.#hitHome(clientX, clientY);
    // A foal near her finger first (it's small, and often at its parent's heel).
    const foal = this.#foalNear(clientX, clientY);
    if (foal) return foal;
    // Her unicorns and the wild one at the fence, by their models.
    const who = new Map<THREE.Object3D, Tap>();
    const state = this.#state;
    for (const [index, unicorn] of state?.unicorns.entries() ?? []) {
      const figure = this.#figure(unicorn.look);
      if (figure) who.set(figure.model.root, { kind: 'unicorn', index });
    }
    const wild = this.#figure(state?.wild?.look);
    if (wild) who.set(wild.model.root, { kind: 'wild' });
    // The seed plots (their pads), and the trees grown in them.
    const plots = [
      ...this.#plots.flatMap((plot) => plot.targets),
      ...this.#plotTrees.flatMap((tree) => (tree?.group.visible ? [tree.crown] : [])),
    ];
    const hits = this.#raycaster.intersectObjects(
      [
        ...who.keys(),
        ...this.#spots,
        ...plots,
        this.#gate.group,
        ...(this.#season?.hit ? [this.#season.hit] : []),
      ],
      true,
    );
    for (const hit of hits) {
      for (let o: THREE.Object3D | null = hit.object; o; o = o.parent) {
        const unicorn = who.get(o);
        if (unicorn) return unicorn;
        const decor: unknown = o.userData['decor'];
        if (typeof decor === 'string') return { kind: 'decor', id: decor };
        if (o.userData['gate'] === true) return { kind: 'gate' };
        const spot = o.userData['spot'] as SpotName | undefined;
        if (spot) return { kind: 'spot', spot };
        const plot = o.userData['plot'] as number | undefined;
        if (plot === undefined) continue;
        // A plot with nothing to do there (planted and growing) is grass to walk to.
        if (state && plotWelcomes(state, plot)) return { kind: 'plot', index: plot };
        return { kind: 'ground', at: [hit.point.x, hit.point.z] };
      }
    }
    const ground = this.#raycaster.intersectObject(this.#ground)[0];
    return ground ? { kind: 'ground', at: [ground.point.x, ground.point.z] } : null;
  }

  /**
   * At a wedding: the garland waiting for her (anywhere within a finger's width of it: its middle's
   * a hole), or the couple themselves (a tap on either puts it over their necks); anything else is
   * nothing.
   */
  #hitWedding(clientX: number, clientY: number): Tap | null {
    if (this.#onGarland(clientX, clientY)) return { kind: 'garland' };
    const couple = (this.#state?.wedding?.picked ?? []).flatMap((look) => {
      const figure = this.#figure(look);
      return figure ? [figure.model.root] : [];
    });
    const targets = this.#wedding.garlandTargets;
    if (targets.length === 0) return null;
    return this.#raycaster.intersectObjects([...targets, ...couple], true).length > 0
      ? { kind: 'garland' }
      : null;
  }

  /**
   * Whether a finger here is on the garland waiting for her: anywhere on it or inside it (its
   * middle's a hole), or within a finger's width of its middle if it's drawn smaller than that.
   */
  #onGarland(clientX: number, clientY: number): boolean {
    if (this.#wedding.garlandTargets.length === 0) return false;
    const middle = this.#wedding.garlandAt(new THREE.Vector3());
    const [x, y] = this.#screenOfPoint(middle);
    const top = this.#screenOfPoint(middle.setY(middle.y + this.#wedding.garlandReach));
    const reach = Math.max(Math.abs(y - top[1]), this.#data.rest.buttonPx * this.#unit);
    return Math.hypot(clientX - x, clientY - y) <= reach;
  }

  /** The page's px in CSS px (the page scales with the screen: see index.html's --u). */
  get #unit(): number {
    return (
      Number.parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--u')) || 1
    );
  }

  /** Where the garland goes under her finger: on the upright plane through where it waits. */
  #garlandUnder(clientX: number, clientY: number): THREE.Vector3 | null {
    const rect = this.canvas.getBoundingClientRect();
    const ndc = new THREE.Vector2(
      ((clientX - rect.left) / rect.width) * 2 - 1,
      -((clientY - rect.top) / rect.height) * 2 + 1,
    );
    this.#raycaster.setFromCamera(ndc, this.#camera);
    const at = this.#wedding.waiting(new THREE.Vector3());
    const facing = this.#camera.getWorldDirection(new THREE.Vector3()).setY(0).normalize();
    const plane = new THREE.Plane().setFromNormalAndCoplanarPoint(facing, at);
    return this.#raycaster.ray.intersectPlane(plane, new THREE.Vector3());
  }

  /**
   * The foal nearest her finger on the screen, within `foals.tapPx` of its middle (a finger's
   * reach round a small target), or null.
   */
  #foalNear(clientX: number, clientY: number): Tap | null {
    const state = this.#state;
    if (!state) return null;
    const reach = this.#data.foals.tapPx * this.#unit;
    let best: { index: number; d: number } | null = null;
    for (const [index, unicorn] of state.unicorns.entries()) {
      if (!state.foals.some((f) => f.look === unicorn.look && !f.grown)) continue;
      const figure = this.#figure(unicorn.look);
      if (!figure?.shown) continue;
      const middle = figure.model.root.localToWorld(
        new THREE.Vector3(0, this.#data.unicorn.height * 0.45, 0),
      );
      const [x, y] = this.#screenOfPoint(middle);
      const d = Math.hypot(clientX - x, clientY - y);
      if (d <= reach && (!best || d < best.d)) best = { index, d };
    }
    return best ? { kind: 'unicorn', index: best.index } : null;
  }

  /** Whether the camera's inside the stable now (the room, or at its mirror). */
  get #inside(): boolean {
    return this.#mode === 'stable' || this.#mode === 'mirror';
  }

  /**
   * Inside the stable: the mirror's glass or the unicorn at it (either goes up to it), or one resting
   * (in its stall, or out in front of it), or its stall (its door, its plate); an empty stall, or
   * one going out in a swap, is nothing.
   */
  #hitInside(): Tap | null {
    const state = this.#state;
    if (!state) return null;
    const who = new Map<THREE.Object3D, Tap>();
    const mirror = atMirror(state);
    for (const unicorn of state.barn) {
      const figure = this.#figure(unicorn.look);
      if (figure?.shown && unicorn.look !== mirror?.look) {
        who.set(figure.model.root, { kind: 'stall', look: unicorn.look });
      }
    }
    const atGlass = this.#figure(mirror?.look);
    if (atGlass) who.set(atGlass.model.root, { kind: 'mirror' });
    const resting = inStalls(state);
    for (const stall of this.#room.stalls) {
      const look = resting[stall.userData['stall'] as number]?.look;
      if (look && look !== mirror?.look && stall.visible) who.set(stall, { kind: 'stall', look });
    }
    const hits = this.#raycaster.intersectObjects([...who.keys(), this.#room.glass], true);
    for (const hit of hits) {
      for (let o: THREE.Object3D | null = hit.object; o; o = o.parent) {
        if (o === this.#room.glass) return { kind: 'mirror' };
        const tap = who.get(o);
        if (tap) return tap;
      }
    }
    return null;
  }

  /** Whether the camera's in her house now (her room, or at her mirror). */
  get #atHome(): boolean {
    return this.#mode === 'home' || this.#mode === 'homeMirror';
  }

  /**
   * In her room: a photo on her wall (opens it big); her mirror's glass, or her (standing at it):
   * either takes her up to it.
   */
  #hitHome(clientX: number, clientY: number): Tap | null {
    const photo = this.#raycaster.intersectObjects(this.#photoWall.targets, false)[0];
    const index = photo?.object.userData['photo'] as number | undefined;
    if (index !== undefined) return { kind: 'photo', index };
    // (Or near enough one: they're small on the wall, and her finger's wide.)
    const near = this.#photoNear(clientX, clientY);
    if (near !== null) return { kind: 'photo', index: near };
    const hits = this.#raycaster.intersectObjects([this.#homeRoom.glass, this.#hero.root], true);
    return hits.length > 0 ? { kind: 'mirror' } : null;
  }

  /** Whether the camera's indoors now: in the stable (its room or its mirror), in class, or home. */
  get #indoors(): boolean {
    return this.#inside || this.#mode === 'school' || this.#atHome || this.#inGreenhouse;
  }

  /** Whether the camera's in the greenhouse (queue 34). */
  get #inGreenhouse(): boolean {
    return this.#mode === 'greenhouse';
  }

  /**
   * The greenhouse's bubble (queue 34): over its roof, the trees' and unicorns' thought bubble with
   * the crop's picture in it, while any of its crops is ready and she's out on the ranch or the
   * map, and no lesson's playing (one thing at a time). Test hook: <body>'s data-roof-bubble while
   * it shows.
   */
  #showRoofBubble(state: GameState, dtS: number): void {
    const out = this.#mode === 'follow' || this.#mode === 'map';
    const ready = readyCrops(state, this.#data);
    const show = out && !lessonRunning(state) && ready.length > 0;
    this.#roofS = show ? this.#roofS + dtS : 0;
    const turn = Math.floor(this.#roofS / this.#data.greenhouse.bubble.turnS);
    const crop = ready[turn % Math.max(1, ready.length)];
    const picture = crop === undefined ? undefined : this.#cropPictures.get(crop);
    if (picture) this.#roofBubble.treatPicture(picture);
    const spot = this.#data.ranch.spots.greenhouse;
    const top = spot.size[1] + spot.roofHeight + this.#data.greenhouse.bubble.above;
    const head = new THREE.Vector3(spot.at[0], top, spot.at[1]);
    const { size, mapSize } = this.#data.greenhouse.bubble;
    const scale = this.#mode === 'map' ? mapSize : size;
    this.#roofBubble.update(show ? 'treat' : null, head, this.#camera, 'far', dtS, scale);
    if (show && crop !== undefined) document.body.dataset['roofBubble'] = crop;
    else delete document.body.dataset['roofBubble'];
  }

  /** The camera and the canvas, for the greenhouse to read her finger by. */
  #roomScreen(): RoomScreen {
    return { camera: this.#camera, rect: this.canvas.getBoundingClientRect() };
  }

  /** What the greenhouse hands back, passed on to the rules. */
  #roomInput(): {
    plant: Input['plantSeed'];
    water: Input['waterCrop'];
    harvest: Input['harvest'];
  } {
    const none = (): void => undefined;
    const input = this.#input;
    return {
      plant: input?.plantSeed ?? none,
      water: input?.waterCrop ?? none,
      harvest: input?.harvest ?? none,
    };
  }

  /** Test hook: what her finger holds in the greenhouse, whether the can pours, a carrot's pull. */
  get greenhouseHolding(): {
    holding: string | null;
    pouring: boolean;
    pull: number | null;
    flying: boolean;
  } {
    const room = this.#greenhouse;
    return { holding: room.holding, pouring: room.pouring, pull: room.pull, flying: room.flying };
  }

  /**
   * Test hooks (the greenhouse): where its things are on the screen (CSS px), while it's in view: the
   * seed basket, the can, her basket, a bed's spot, a crop's leaves, a ripe berry, a strawberry
   * jar's body. Null elsewhere.
   */
  greenhouseOnScreen(
    what: 'seeds' | 'can' | 'basket' | 'spot' | 'leaves' | 'berry' | 'jar' | 'sow' | 'pour',
    bed = 0,
    spot = 0,
    index = 0,
  ): [number, number] | null {
    if (!this.#inGreenhouse) return null;
    const screen = this.#roomScreen();
    const room = this.#greenhouse;
    if (what === 'seeds') return room.seedsOnScreen(screen, bed);
    if (what === 'berry') return room.berryOnScreen(bed, spot, index, screen);
    if (what === 'jar') return room.jarOnScreen(bed, spot, screen);
    if (what === 'can') return room.canOnScreen(screen);
    if (what === 'basket') return room.basketOnScreen(screen);
    if (what === 'spot') return room.spotOnScreen(bed, spot, screen);
    if (what === 'sow' || what === 'pour') return room.fingerFor(what, bed, spot, screen);
    return room.leavesOnScreen(bed, spot, screen);
  }

  /** Whether the camera's in class now (in the schoolhouse, at her desk). */
  get inClass(): boolean {
    return this.#mode === 'school';
  }

  /**
   * Going in or out of a building's door (the stable's, the schoolhouse's): the screen fades to the
   * sky's colour over its `door.fadeS`, the camera cuts to the other side, and it fades back in.
   * Test hooks: <body>'s data-room is "stable" or "mirror" (in the stable), or "home" or
   * "homeMirror" (in her house), once the camera's there (from the frame it arrives), gone
   * outside; data-school is there while it's in class.
   */
  #goThroughDoor(inside: CameraMode | null, through: Building, dtS: number): void {
    if (!this.#fade.busy) {
      const { fadeS } = doorOf(through, this.#data);
      if (inside !== null && !this.#indoors) this.#fade.start(inside, fadeS);
      else if (inside === null && this.#indoors) this.#fade.start('follow', fadeS);
    }
    const cut = this.#fade.update(dtS);
    if (!cut) return;
    this.setMode(cut.to);
    // Straight there, no swoop (the screen's faded out), at the view's own width (the classroom's
    // is wider).
    this.#placed = false;
    this.#swoopS = Infinity;
    this.resize();
  }

  /**
   * Swings each building's door in on its hinges as far as the rules say it's open. Test hooks:
   * doorAngle (the barn's) and schoolDoorAngle, and <body>'s data-doors (the barn's),
   * data-school-door and data-house-door ("opening", "open", "shutting") while they're not shut.
   */
  #swingDoors(state: GameState): void {
    for (const [building, door] of this.#doors) {
      const open = doorOpenNow(state, building, this.#data);
      door.swing(open, doorOf(building, this.#data).openRad);
      const way = passageOf(state, building)?.way;
      // Shutting behind her going out, or (the barn's) behind one that's gone in to rest.
      const shutting =
        way === 'out' || (building === 'stable' && !way && walkerDoorShutting(state, this.#data));
      const tag = open <= 0 ? null : open >= 1 ? 'open' : shutting ? 'shutting' : 'opening';
      const name =
        building === 'stable'
          ? 'data-doors'
          : building === 'house'
            ? 'data-house-door'
            : building === 'greenhouse'
              ? 'data-greenhouse-door'
              : 'data-school-door';
      const body = document.body;
      if (tag === null) body.removeAttribute(name);
      else if (body.getAttribute(name) !== tag) body.setAttribute(name, tag);
    }
  }

  /** How far round (radians) the barn's doors have swung in, as last drawn (for tests). */
  get doorAngle(): number {
    return this.#doors.get('stable')?.angle ?? 0;
  }

  /** How far round (radians) the schoolhouse's door has swung in, as last drawn (for tests). */
  get schoolDoorAngle(): number {
    return this.#doors.get('school')?.angle ?? 0;
  }

  /**
   * The weather outside (indoors, but for the greenhouse, there's none): the rain's drops (none in
   * the greenhouse's room: she sees them through its glass), the sky's grey, the far grass's haze
   * and the light a little dimmer with it, and the rainbow.
   */
  #drawWeather(outside: boolean, dtS: number): void {
    const { rain, gloom, rainbow } = this.#weather;
    const { look } = this.#data.weather;
    const { scene } = this.#data;
    const inGreenhouse = this.#litInside === 'greenhouse';
    this.#rain.update(
      this.#camera,
      dtS,
      outside ? rain : 0,
      inGreenhouse ? this.#greenhouseBox : null,
    );
    // The season: its snow (none in the greenhouse's room, as the rain) and its lights' twinkle.
    const snowing = this.#seasonId !== null && outside ? this.#snowAmount : 0;
    this.#snow.update(this.#camera, dtS, snowing, inGreenhouse ? this.#greenhouseBox : null);
    if (this.#season) {
      this.#season.group.visible = outside;
      this.#season.update(this.#timeS, dtS);
    }
    this.#skyline.gloom = gloom;
    this.#skyline.rainbow = rainbow;
    const grey = outside ? gloom : 0;
    this.#hemi.intensity = scene.hemi.strength * (1 - look.dim * grey);
    this.#sun.intensity = scene.sun.strength * (1 - look.dim * grey);
    this.#hazeNow.copy(this.#haze).lerp(this.#rainHaze, grey * look.gloom.haze);
    this.#scene.fog?.color.copy(this.#hazeNow);
    // (Behind the ranch while the backdrop's hidden: the far grass's haze. Indoors each room sets
    // its own.)
    if (this.#litInside === 'ranch') this.#renderer.setClearColor(this.#hazeNow);
    const tag = (name: string, share: number): void => {
      const shown = Math.round(share * 100);
      if (shown > 0) document.body.dataset[name] = String(shown);
      else if (name in document.body.dataset) Reflect.deleteProperty(document.body.dataset, name);
    };
    tag('snow', snowing);
    tag('rain', outside ? rain : 0);
    tag('rainbow', outside ? rainbow : 0);
    if (this.#seasonId !== null && this.#season?.group.visible) {
      if (document.body.dataset['season'] !== this.#seasonId) {
        document.body.dataset['season'] = this.#seasonId;
        // (What it cost: draws and bulbs, for the budget check.)
        document.body.dataset['seasonDraws'] = String(this.#season.draws);
        document.body.dataset['seasonBulbs'] = String(this.#season.bulbs);
      }
      if (this.#season.hit) {
        const lights = this.#season.treeLights ? 'on' : 'off';
        if (document.body.dataset['treeLights'] !== lights) {
          document.body.dataset['treeLights'] = lights;
        }
      }
    } else if ('season' in document.body.dataset) {
      for (const name of ['season', 'seasonDraws', 'seasonBulbs', 'treeLights']) {
        Reflect.deleteProperty(document.body.dataset, name);
      }
    }
  }

  /**
   * Inside the stable (or in class, or her room), a warm dark brown behind everything instead of
   * the sky, and the light from below warm (off its floor) instead of the grass's green, and the
   * stable's room (or hers) drawn; back to the ranch's outside.
   */
  #lightInside(): void {
    const lit = this.#inside
      ? 'stable'
      : this.#mode === 'school'
        ? 'school'
        : this.#atHome
          ? 'home'
          : this.#inGreenhouse
            ? 'greenhouse'
            : 'ranch';
    if (lit === this.#litInside) return;
    this.#litInside = lit;
    // The room's only drawn while the camera's in it: under the ranch the ground hides it, but
    // the phone would still draw it (and its planks, straw and beam) behind the ground every frame.
    this.#room.group.visible = lit === 'stable';
    this.#homeRoom.group.visible = lit === 'home';
    this.#greenhouse.group.visible = lit === 'greenhouse';
    const { scene, stable, school, home, greenhouse } = this.#data;
    const inside =
      lit === 'stable'
        ? { background: stable.colours.background, bounce: stable.colours.bounce }
        : lit === 'school'
          ? { background: school.room.background, bounce: school.room.bounce }
          : lit === 'home'
            ? { background: home.colours.background, bounce: home.colours.bounce }
            : lit === 'greenhouse'
              ? { background: greenhouse.colours.background, bounce: greenhouse.colours.bounce }
              : null;
    this.#renderer.setClearColor(
      this.#materials.colour(inside ? inside.background : scene.fog.colour),
    );
    this.#hemi.groundColor.set(inside ? this.#materials.colour(inside.bounce) : scene.hemi.ground);
  }

  /** Puts on whatever the state says is worn, moves everything on by `dtS` and draws a frame. */
  render(state: GameState, dtS: number): void {
    // Paused, nothing changes (not a step of a walk, a clip or a camera): the frame's only drawn
    // again as it was (the screen may have changed size). Updating everything a zero step on
    // instead swapped a unicorn stopping mid-walk to its standing clip with no time to fade it in,
    // and it vanished.
    if (state.paused) {
      this.#draw(state, 0);
      return;
    }
    // The care or water view whenever the state says she's caring or watering, and back to her
    // when she's done.
    const close =
      state.caring !== null || state.befriending
        ? 'care'
        : state.watering
          ? 'water'
          : state.hosing
            ? 'hose'
            : state.haying
              ? 'hay'
              : state.picking
                ? 'tree'
                : state.planting
                  ? 'plant'
                  : null;
    // Inside the stable: in through its door (a fade), then round the room and up to its mirror.
    // In class: in through the schoolhouse door the same way. (On her way in or out, the door
    // swings on the ranch and she steps through it.)
    // Home: in through her front door the same way, to her room and up to her mirror.
    const inClass = lessonPassage(state.lesson)?.way === 'inside';
    const inside: CameraMode | null =
      state.stable?.way === 'inside'
        ? state.stable.mirror
          ? 'mirror'
          : 'stable'
        : state.home?.way === 'inside'
          ? state.home.mirror
            ? 'homeMirror'
            : 'home'
          : inClass
            ? 'school'
            : state.greenhouse?.way === 'inside'
              ? 'greenhouse'
              : null;
    const doorway = this.#fade.busy || (inside !== null) !== this.#indoors;
    const through = state.lesson
      ? 'school'
      : state.home
        ? 'house'
        : state.greenhouse
          ? 'greenhouse'
          : 'stable';
    if (!this.#tour) this.#goThroughDoor(inside, through, dtS);
    this.#swingDoors(state);
    if (this.#tour) {
      // The title's tour: in the place it's at (the camera's set in #frame).
    } else if (doorway) {
      // Going through the door: the fade sees to the camera.
    } else if (inside !== null) {
      if (this.#mode !== inside) this.setMode(inside);
    }
    // A wild one's introduction: in on it, then back to where the camera was (following her, or
    // the map).
    else if (state.intro && this.#mode !== 'intro') {
      this.#beforeIntro = this.#mode === 'map' || this.#mode === 'wedding' ? this.#mode : 'follow';
      this.setMode('intro');
    } else if (!state.intro && this.#mode === 'intro') this.setMode(this.#beforeIntro);
    // A wedding (queue 24): from when the couple set off for the arch to the naming card's ✓, the
    // camera's on the arch (but for the foal's reveal card, above).
    else if (!state.intro && ceremony(state) && this.#mode !== 'wedding') {
      this.setMode('wedding');
      this.#shot = 'wide';
      this.#shotS = Infinity;
    } else if (!ceremony(state) && this.#mode === 'wedding') this.setMode('follow');
    else if (close && this.#mode !== close) this.setMode(close);
    else if (!close && this.#close) this.setMode('follow');
    this.#state = state;
    this.#dress(state);
    this.#timeS += dtS;
    this.#hero.walk(this.#placeHero(state, dtS), dtS);
    this.#placeUnicorns(state, dtS);
    this.#photoWall.show(this.#renderer, state.photos, this.#atHome);
    if (this.#inGreenhouse) {
      this.#greenhouse.update(state, dtS, this.#roomScreen(), this.#roomInput());
    }
    // Test hooks: <body>'s data-holding (in the greenhouse: "seed", "can", "tug") and data-pouring.
    const holding = this.#inGreenhouse ? this.#greenhouse.holding : null;
    const bodyTags = document.body.dataset;
    if (holding === null) delete bodyTags['holding'];
    else if (bodyTags['holding'] !== holding) bodyTags['holding'] = holding;
    if (this.#inGreenhouse && this.#greenhouse.pouring) bodyTags['pouring'] = '';
    else delete bodyTags['pouring'];
    // data-cues: what's cued to touch next ("seeds", "can", "tug"); data-spot-glow: each spot's
    // glow ("-" none, "o" faint, "O" full).
    const cued = this.#inGreenhouse ? this.#greenhouse.cued : null;
    // data-spot-timer: each spot's countdown ring (tenths of its wait left, 9 to 0; "-" none).
    if (!cued) {
      delete bodyTags['cues'];
      delete bodyTags['spotGlow'];
      delete bodyTags['spotTimer'];
    } else {
      const timers = this.#greenhouse.timers;
      if (bodyTags['cues'] !== cued.things) bodyTags['cues'] = cued.things;
      if (bodyTags['spotGlow'] !== cued.spots) bodyTags['spotGlow'] = cued.spots;
      if (bodyTags['spotTimer'] !== timers) bodyTags['spotTimer'] = timers;
    }
    this.#showRoofBubble(state, dtS);
    this.#snap(state);
    this.#levels(state, dtS);
    const foal = this.#figure(state.wedding?.foal ?? undefined);
    this.#wedding.owl.speaking = this.owlSpeaking;
    this.#wedding.show(
      state.wedding,
      this.#couple(),
      foal ? foal.model.root.position : null,
      this.#camera,
      dtS,
    );
    this.#trough.fill(state.trough);
    this.#hay.fill(state.manger, dtS);
    this.#showOpening(state, dtS);
    const apple = this.#data.ranch.spots.tree.apple;
    const here = state.picking ? state.plot : undefined;
    this.#tree.show(
      {
        water: state.tree.water,
        stage: treeStage(state.tree, this.#data),
        thirsty: treeThirsty(state.tree),
        basket: state.basket[apple] ?? 0,
        picked: here === null ? this.#tapped : null,
        knocked: here === null && this.#knocked,
        swell: this.#appleSwell(state, dtS),
      },
      dtS,
    );
    this.#tree.update(dtS, this.#camera);
    this.#showPlots(state, dtS);
    // (After every tree: what they've just picked is on its way.)
    this.#appleCrates.show(state.basket, dtS);
    this.#tapped = null;
    this.#knocked = false;
    // Each tap's wheel shows its valve while she's at it (it's shut whenever she isn't).
    const shut = state.valve <= 0;
    this.#trough.hose.valve(state.watering ? state.valve : 0, this.#mode === 'water' && shut, dtS);
    this.#tapHose.valve(state.hosing ? state.valve : 0, this.#mode === 'hose' && shut, dtS);
    this.#petted(state);
    this.#hero.update(this.#timeS);
    // Up close, it leans its head to her, and holds it there as long as she stays.
    this.#near(state)?.model.lean(this.#camera.position);
    this.#lightInside();
    this.#inClass(state, dtS);
    let wet: Reaction | null = null;
    for (const figure of this.#figures.values()) {
      if (!figure.shown) continue;
      figure.model.update(dtS);
      wet ??= figure.model.rainReaction;
    }
    // Test hook: <body>'s data-rain-react is "shake" or "shiver" while a unicorn's doing one.
    if (wet === null) delete document.body.dataset['rainReact'];
    else if (document.body.dataset['rainReact'] !== wet) document.body.dataset['rainReact'] = wet;
    this.#frame(state, dtS);
    // First person: her doll hides as the camera comes down to her eyes; her hand shows instead.
    // At her desk in class she's the camera too.
    const up = this.#close;
    // Inside the stable she's the camera, as up close. (In her room she stands at her mirror.)
    this.#hero.root.visible =
      this.#atHome ||
      (!this.#inside &&
        this.#mode !== 'school' &&
        (!up || this.#eye.distanceTo(this.#closeEye) > this.#data.camera.care.hideM));
    // At a tap and the manger, only while her finger's down (on the hose, the wheel or her fork);
    // at a seed plot too, or while she holds her shovel (ready over the plot). At the apple tree
    // she taps apples and shakes it: no hand.
    const tool = this.#hoseTap !== null || this.#mode === 'hay' || this.#mode === 'plant';
    const ready = this.#mode === 'plant' && state.held.kind === 'shovel';
    // At the fence (a wild one isn't for petting) only while she's carrying an apple.
    const fence = state.befriending && !this.#carrying;
    this.#hand.group.visible =
      up && this.#mode !== 'tree' && !fence && (!tool || ready || this.#finger !== null);
    const held = this.#mode === 'care' && state.held.kind === 'treat' ? state.held.treat : null;
    if (held !== this.#heldApple) this.#hand.jump();
    this.#heldApple = held;
    // (At a seed plot, what's in her hand is the planting's: see #aimPlanting.)
    if (this.#mode !== 'plant') {
      this.#hand.hold(this.#mode === 'care' && state.held.kind === 'brush' ? 'brush' : null);
      this.#hand.tilt(this.#data.camera.hand.tilt);
    }
    this.#frameS = dtS;
    this.#dragS += dtS;
    this.#aimHand(state);
    this.#hand.update(dtS);
    this.#feeding(dtS);
    if (state.held.kind === 'brush') this.#brushing(state, dtS);
    else this.#stroking(state, dtS);
    this.#shimmer(state, dtS);
    this.#watering(state, dtS);
    this.#haying(dtS);
    // Test hook: <body>'s data-glow names the target glowing now ("trough", "manger" or "tree").
    const glowing = this.#trough.glowing
      ? 'trough'
      : this.#hay.glowing
        ? 'manger'
        : this.#treeGlowing
          ? 'tree'
          : this.#plotGlowing !== null
            ? 'plot'
            : this.#treat.glowing
              ? 'mouth'
              : null;
    const tags = document.body.dataset;
    if (glowing === null) delete tags['glow'];
    else if (tags['glow'] !== glowing) tags['glow'] = glowing;
    // Test hooks: <body>'s data-gate ("shut", "open" or "moving") and data-rattles (how many times
    // it's rattled); data-cue, what the opening's green cue is on ("unicorn", "trough"), with
    // data-cue-strength its strength.
    if (tags['gate'] !== this.#gate.state) tags['gate'] = this.#gate.state;
    if (tags['rattles'] !== String(this.#gate.rattles))
      tags['rattles'] = String(this.#gate.rattles);
    const cueOn = this.#cue === null ? undefined : this.#cue.on;
    if (cueOn === undefined) {
      delete tags['cue'];
      delete tags['cueStrength'];
    } else {
      if (tags['cue'] !== cueOn) tags['cue'] = cueOn;
      const strength = String(this.#cue?.strength);
      if (tags['cueStrength'] !== strength) tags['cueStrength'] = strength;
    }
    // Test hooks: <body>'s data-guide-cue is what a guide cues (queue 39), with its strength.
    const guideOn = this.#guideCue === null ? undefined : this.#guideCue.on;
    if (guideOn === undefined) {
      delete tags['guideCue'];
      delete tags['guideCueStrength'];
    } else {
      if (tags['guideCue'] !== guideOn) tags['guideCue'] = guideOn;
      const strength = String(this.#guideCue?.strength);
      if (tags['guideCueStrength'] !== strength) tags['guideCueStrength'] = strength;
    }
    // Test hook: <body>'s data-sway is there while the apple tree sways (she's shaking it).
    const swaying = this.#picked.swaying;
    if (swaying && tags['sway'] === undefined) tags['sway'] = '';
    if (!swaying && tags['sway'] !== undefined) delete tags['sway'];
    // Test hooks: <body>'s data-wiggle is there while a unicorn wiggles (fed its favourite),
    // data-decline while one politely declines a treat (or the wild one an apple it doesn't love),
    // data-carry while she carries an apple, and data-hop while the wild one hops the fence.
    const flag = (name: string, on: boolean): void => {
      const attribute = `data-${name}`;
      if (on !== document.body.hasAttribute(attribute))
        document.body.toggleAttribute(attribute, on);
    };
    const figures = [...this.#figures.values()];
    flag(
      'wiggle',
      figures.some((figure) => figure.shown && figure.model.wiggling),
    );
    flag(
      'decline',
      figures.some((figure) => figure.shown && figure.model.declining),
    );
    flag('carry', this.#carrying);
    // Test hooks: data-brush-sparkles and data-brush-tufts are how many bursts of sparkles and of
    // tufts brushing has thrown, and data-shimmers how many shimmers have swept through a unicorn
    // she's brushed full.
    if (tags['brushSparkles'] !== String(this.#brushBursts)) {
      tags['brushSparkles'] = String(this.#brushBursts);
    }
    if (tags['brushTufts'] !== String(this.#tuftBursts)) {
      tags['brushTufts'] = String(this.#tuftBursts);
    }
    // data-tuft-colour and data-tuft-part: the palette colour of the last wisps of hair it threw,
    // and the part they came off ("coat" or "mane").
    if (this.#tuftColour !== null && tags['tuftColour'] !== this.#tuftColour) {
      tags['tuftColour'] = this.#tuftColour;
    }
    if (this.#tuftPart !== null && tags['tuftPart'] !== this.#tuftPart) {
      tags['tuftPart'] = this.#tuftPart;
    }
    if (tags['shimmers'] !== String(this.#shimmers)) tags['shimmers'] = String(this.#shimmers);
    flag('hop', (state.wild?.hopS ?? -1) >= 0);
    this.#introduce(state, dtS);
    this.#hearts.update(dtS, this.#camera);
    for (const figure of figures) {
      figure.sparkles.update(dtS, this.#camera);
      figure.brushed.update(dtS, this.#camera);
      figure.tufts.update(dtS, this.#camera);
    }
    this.#think(state, dtS);
    this.#draw(state, dtS);
  }

  /**
   * In class: the owl and the apples on her desk as the lesson goes; in a take-away, her unicorn
   * eating them one at a time, its head turned and its neck reaching till its muzzle's on each
   * (Brandon, Dec 9); looking at her while the owl asks. Test hooks: <body>'s data-desk is how many
   * apples are on her desk, from the frame they come (or go); muzzleGap how far (m) its muzzle is
   * from the apple it's eating; data-beak is "talking" from the frame the owl's beak starts going
   * (one of his lines can be heard) to the frame it stops, and beakOpen how far open it's drawn.
   */
  #inClass(state: GameState, dtS: number): void {
    const lesson = this.#mode === 'school' ? state.lesson : null;
    const figure = this.#figure(lesson?.classmate);
    const now = eating(lesson, this.#data);
    const sum = sumOf(lesson);
    const apple = sum && now ? this.#classroom.appleAt(sum, now.apple) : null;
    figure?.model.eat(apple);
    if (figure && lesson && (lesson.phase === 'ask' || lesson.phase === 'right')) {
      figure.model.lean(this.#camera.position);
    }
    const mouth = figure ? figure.model.nosePosition(new THREE.Vector3()) : null;
    this.#muzzleGap = mouth && apple && now ? { ...now, m: mouth.distanceTo(apple) } : null;
    this.#classroom.update(lesson, mouth, this.owlSpeaking, dtS);
    const count = String(this.#classroom.count);
    const tags = document.body.dataset;
    if (!lesson) delete tags['desk'];
    else if (tags['desk'] !== count) tags['desk'] = count;
    const beak = this.#classroom.owl.speaking;
    if (!beak) delete tags['beak'];
    else if (tags['beak'] !== 'talking') tags['beak'] = 'talking';
  }

  /** How far open the owl's beak is, as last drawn (radians; 0 is shut), for tests. */
  get beakOpen(): number {
    return this.#classroom.owl.beakOpen;
  }

  /**
   * In class, the apple her unicorn's eating (its index among hers), how far into eating it, and
   * how far (m) its muzzle is from it, as last drawn; null while it isn't eating (for tests).
   */
  get muzzleGap(): { apple: number; step: string; t: number; m: number } | null {
    return this.#muzzleGap;
  }

  /** Draws the frame: the ranch, an introduction's card, the tabs' portraits, a level-up's card. */
  #draw(state: GameState, dtS: number): void {
    this.#aimRing.show(state.paused ? null : this.#ringAt());
    // The frame's stats count both passes (the ranch and the portrait), for ?hud.
    this.#renderer.info.reset();
    // Outside, the skyline's backdrop behind everything (in the greenhouse too, tipped down into
    // its panes): part of the scene, at its very back. Indoors it's hidden (from the mirrors too).
    const outside = this.#litInside === 'ranch' || this.#litInside === 'greenhouse';
    const tilt = this.#litInside === 'greenhouse' ? this.#data.greenhouse.skyTiltDeg : 0;
    this.#skyline.update(this.#camera, dtS, outside, THREE.MathUtils.degToRad(tilt));
    this.#drawWeather(outside, dtS);
    // Inside the stable, the mirror shows the unicorn at it, and each stall's plate the one resting
    // there.
    const reflected = this.#inside ? this.#figure(atMirror(state)?.look) : undefined;
    if (reflected) this.#room.reflect(this.#renderer, this.#scene, reflected.layer);
    else if (this.#inside && !this.#mirrorEmpty) {
      // Nobody at it (the one there went in for a rest): just the glass, once.
      this.#room.reflect(this.#renderer, this.#scene, emptyLayer);
    }
    this.#mirrorEmpty = this.#inside && !reflected;
    if (this.#inside) this.#drawPlates(state);
    // In her room, her mirror shows her and the room behind her.
    if (this.#atHome) this.#homeRoom.reflect(this.#renderer, this.#scene);
    this.#renderer.render(this.#scene, this.#camera);
    this.#drawCard(state);
    // Each of her unicorns' portraits, in its tab's window (not over an introduction's card, or the
    // "who goes to rest?" card: the tabs step aside for them).
    const picking = state.wedding?.phase === 'pick' || state.wedding?.phase === 'family';
    const covered =
      state.intro ||
      state.resting ||
      picking ||
      state.grownUp !== null ||
      state.wedding?.phase === 'snap' ||
      (state.home?.photo ?? null) !== null;
    const tabs = covered ? [] : state.unicorns.entries();
    for (const [index, unicorn] of tabs) {
      const window = this.#portraitWindows[index];
      const figure = this.#figure(unicorn.look);
      if (!window || !figure) continue;
      figure.portrait.draw(this.#renderer, this.#scene, window.getBoundingClientRect(), dtS);
    }
    // The "who goes to rest?" card's portraits, each in its window.
    for (const { look, window } of state.resting ? this.#restWindows : []) {
      this.#figure(look)?.portrait.draw(
        this.#renderer,
        this.#scene,
        window.getBoundingClientRect(),
        dtS,
      );
    }
    // The wedding arch's picker's portraits, each in its window: resting ones too (drawn for the
    // moment: a portrait sees only its own layer, so where it was last doesn't show).
    for (const { look, window } of picking ? this.#archWindows : []) {
      const figure = this.#figure(look);
      if (!figure) continue;
      const shown = figure.shown;
      figure.model.root.visible = true;
      figure.portrait.draw(this.#renderer, this.#scene, window.getBoundingClientRect(), dtS);
      figure.model.root.visible = shown;
    }
    // A level-up's unicorn, in its card's big window (over the game, dimmed behind it).
    const levelUp = state.levelUp;
    const stage = levelUp ? this.#figure(state.unicorns[levelUp.index]?.look) : undefined;
    if (levelUp && stage && this.#levelWindow) {
      const rect = this.#levelWindow.getBoundingClientRect();
      const reward = rewardOf(levelUp.level, this.#data);
      if (reward) stage.stage.focus = this.#data.levels.card.focus[reward.kind];
      // Its sparkles turned to face the card's camera (they face the ranch's till next frame).
      stage.stage.draw(this.#renderer, this.#scene, rect, dtS, (camera) => {
        stage.sparkles.face(camera);
        stage.rainbow.face(camera);
        stage.trail.face(camera);
      });
    }
    // A family photo opened big, and the one just snapped at a wedding, each in its window.
    const open = state.home?.photo ?? null;
    const big = open === null ? null : this.#photoWall.picture(open);
    if (big && this.#photoWindow) {
      this.#pictures.draw(this.#renderer, big, this.#photoWindow.getBoundingClientRect());
    }
    const snapped = this.#snapped?.target?.texture;
    if (snapped && this.#snapWindow && state.wedding?.phase === 'snap') {
      this.#pictures.draw(this.#renderer, snapped, this.#snapWindow.getBoundingClientRect());
    }
    // A foal that's just grown up, whole, in the "All grown up!" card's window.
    const grown = this.#figure(state.grownUp ?? undefined);
    if (grown && this.#grownWindow && !levelUp) {
      grown.stage.focus = this.#data.levels.card.focus.sparkles;
      grown.stage.draw(
        this.#renderer,
        this.#scene,
        this.#grownWindow.getBoundingClientRect(),
        dtS,
        (camera) => {
          grown.sparkles.face(camera);
          grown.trail.face(camera);
        },
      );
    }
    // The unicorn she's naming, its head up close in the naming card's window.
    const naming = state.naming;
    const named = naming ? this.#figure(state.unicorns[naming.index]?.look) : undefined;
    if (naming && named && this.#namingWindow && !levelUp) {
      named.stage.focus = this.#data.naming.card.focus;
      named.stage.draw(
        this.#renderer,
        this.#scene,
        this.#namingWindow.getBoundingClientRect(),
        dtS,
        (camera) => {
          named.sparkles.face(camera);
          named.trail.face(camera);
        },
      );
    }
  }

  /**
   * Where one of her unicorns (by who it is) is on the screen while it's in the stable (its middle,
   * or null if it isn't in here), for tests.
   */
  insideOnScreen(look: string): [number, number] | null {
    const figure = this.#figure(look);
    if (!figure?.shown || !this.#inside) return null;
    return this.#screenOfPoint(figure.model.root.localToWorld(new THREE.Vector3(0, 0.9, 0)));
  }

  /** The wedding arch's picker's portrait windows, to draw each one in while it's up. */
  showArchWindows(windows: readonly { look: string; window: HTMLElement }[]): void {
    this.#archWindows = windows;
  }

  /** The "who goes to rest?" card's portrait windows, to draw each one in while it's up. */
  showRestWindows(windows: readonly { look: string; window: HTMLElement }[]): void {
    this.#restWindows = windows;
  }

  /**
   * Draws each stall's plate again when what it shows has changed (who rests there, and what it
   * wears), or the first time in: the portrait of the one resting there, or an empty window.
   */
  #drawPlates(state: GameState): void {
    const frame = this.#data.frames[state.frame];
    const window = this.#materials.colour(frame?.window ?? 'frameWindow');
    for (const [index, unicorn] of inStalls(state).entries()) {
      const key = `${unicorn.look} ${unicorn.horn} ${String(unicorn.sparkles)} ${String(unicorn.shimmer)}`;
      const figure = this.#figure(unicorn.look);
      const target = this.#room.plateTarget(index);
      if (this.#plates[index] === key || !figure || !target) continue;
      this.#plates[index] = key;
      figure.portrait.drawTo(this.#renderer, this.#scene, target);
    }
    for (let index = inStalls(state).length; index < this.#data.stable.stalls.most; index++) {
      const target = this.#room.plateTarget(index);
      if (this.#plates[index] === '' || !target) continue;
      this.#plates[index] = '';
      this.#room.blankPlate(this.#renderer, index, window);
    }
  }

  /** Where the mirror's glass is on the screen (its middle), in the stable or her room, for tests. */
  mirrorOnScreen(): [number, number] | null {
    const glass = this.#inside ? this.#room.glass : this.#atHome ? this.#homeRoom.glass : null;
    return glass ? this.#screenOfPoint(glass.getWorldPosition(new THREE.Vector3())) : null;
  }

  /**
   * Every twirl at her mirror in this pose (by its name), for screenshots, tests and showing a pose
   * off (a ?pose= link). False if there's no pose called that.
   */
  pinPose(id: string): boolean {
    this.#pinnedPose = poseNamed(id, this.#data);
    return this.#pinnedPose !== null;
  }

  /** Whether she's twirling at her mirror (or about to, once her umbrella's put away). */
  get twirling(): boolean {
    return this.#twirlWaits || this.#twirlS < twirlLengthS(this.#data);
  }

  /** She starts turning round once at her mirror, in a dance pose. */
  #twirl(): void {
    this.#twirlS = 0;
    this.#pose = this.#pinnedPose ?? pickPose(this.#poses, this.#data, this.#pose?.id ?? null);
  }

  /**
   * Stands her where the state says, or in her room at her mirror, facing it (the rules keep her
   * at her front door; this is only where she's drawn while she's in here), turning round once in
   * a dance pose each time she puts something on. Returns how far she walked (m): none, in her
   * room. Test hook: <body>'s data-pose is the pose's name from the frame her arms and legs start
   * into it until the frame they're back as they hang. In the opening, as her first unicorn says
   * hello, her surprise: her hands to her cheeks, and the "!" over her head (data-exclaim while
   * it shows).
   */
  #placeHero(state: GameState, dtS: number): number {
    if (this.#mode !== 'homeMirror') this.#twirlWaits = false;
    if (this.#twirlWaits && !this.#hero.holdingUmbrella) {
      this.#twirlWaits = false;
      this.#twirl();
    }
    if (this.#atHome) this.#twirlS += dtS;
    else this.#twirlS = Infinity;
    const twirling = this.#twirlS < twirlLengthS(this.#data);
    if (twirling && this.#pose) document.body.dataset['pose'] = this.#pose.id;
    else delete document.body.dataset['pose'];
    const surprise = this.#atHome ? null : openingSurprise(state, this.#data);
    this.#exclaim.show(surprise?.pop ?? null);
    this.#hero.pose(
      twirling && this.#pose
        ? twirlJoints(this.#twirlS, this.#pose, this.#data)
        : surprise
          ? blendJoints(this.#rest, this.#data.opening.surprise.pose, surprise.pose)
          : this.#rest,
    );
    if (!this.#atHome) {
      const moved = this.#heroBody.place(state.hero.at, state.hero.heading, dtS);
      // Back from her room, she's put at her door: that's no step.
      const back = this.#heroAtHome;
      this.#heroAtHome = false;
      return back ? 0 : moved;
    }
    this.#heroAtHome = true;
    const room = this.#homeRoom;
    this.#heroBody.place(room.ground(this.#data.home.spot), room.facingMirror, dtS, room.floor);
    this.#hero.root.rotation.y += Math.PI * 2 * twirlTurn(this.#twirlS, this.#data);
    return 0;
  }

  /** Draws a level-up's unicorn under this element (its card's window). */
  showLevelCard(window: HTMLElement): void {
    this.#levelWindow = window;
  }

  /** Draws the unicorn she's naming under this element (the naming card's window). */
  showNamingCard(window: HTMLElement): void {
    this.#namingWindow = window;
  }

  /** The gate rattles on its hinge (a tap on it, shut): it stays shut. Looks only. */
  rattleGate(): void {
    this.#gate.rattle();
  }

  /**
   * The opening (queue 31): the gate swung as far open as the rules say, and its green cue, a ring
   * round her first unicorn's feet while she's to pet it (the trough's is its rim: #watering).
   */
  #showOpening(state: GameState, dtS: number): void {
    this.#gate.show(gateOpen(state, this.#data), dtS);
    this.#cue = openingCue(state, this.#data);
    // (Or a guide's: the unicorn it's about, to tap up close. Queue 39.)
    const guide = guideCue(state, this.#data);
    this.#guideCue = guide;
    const ring =
      (this.#cue?.on === 'unicorn' || guide?.on === 'unicorn') && this.#mode === 'follow';
    const look =
      this.#cue?.on === 'unicorn'
        ? state.unicorns[firstIndex(state, this.#data)]?.look
        : guide?.look;
    const figure = ring ? this.#figure(look) : undefined;
    if (figure) {
      const at = figure.model.root.position;
      this.#cueRing.group.position.set(at.x, 0, at.z);
    }
    this.#cueRing.show(figure !== undefined, dtS, this.#cue?.strength ?? guide?.strength);
    // (A place's guide, queue 40: the ring at her mirror's feet. A building's invite: round it.)
    this.#mirrorRing.show(guide?.on === 'mirror', dtS, guide?.strength);
    const invite = inviteCue(state);
    for (const [id, glow] of this.#inviteGlows) {
      glow.show(invite === id && this.#mode === 'follow', dtS);
    }
  }

  /**
   * How much bigger her tree's apples are just now: swelling and back while a guide cues them, as
   * she stands at the tree (queue 40), none otherwise.
   */
  #appleSwell(state: GameState, dtS: number): number {
    const guide = guideCue(state, this.#data);
    if (guide?.on !== 'apples' || this.#mode !== 'tree') {
      this.#cueS = 0;
      return 0;
    }
    this.#cueS += dtS;
    const { swell, pulseS } = this.#data.guides.cue;
    const beat = 0.5 - 0.5 * Math.cos((2 * Math.PI * this.#cueS) / pulseS);
    return swell * beat * guide.strength;
  }

  /** Whether her fork has a forkful on it (at the manger), for the guides (queue 39). */
  get forked(): boolean {
    return this.#mode === 'hay' && this.#loaded;
  }

  /**
   * One of her unicorns whinnies (queue 45): its head tosses up in time with it (`pitch`, how fast
   * its whinny plays). Looks only.
   */
  whinny(look: string, pitch: number): void {
    this.#figure(look)?.model.whinny(this.#data.sounds.whinny.toss, pitch);
  }

  /** The unicorn whinnying now (its toss going), or null: for the test hook data-whinny. */
  get whinnying(): string | null {
    for (const figure of this.#figures.values()) {
      if (figure.shown && figure.model.whinnying) return figure.model.look;
    }
    return null;
  }

  /** One of her unicorns perks up (a name tapped for it): a happy toss of its head. Looks only. */
  perk(look: string | undefined): void {
    this.#figure(look)?.model.toss();
  }

  /** Where a level-up's card frames its unicorn's new thing, as last drawn (for the tests). */
  levelFraming(state: GameState): Framing | null {
    const up = state.levelUp;
    return (up && this.#figure(state.unicorns[up.index]?.look)?.stage.framing()) ?? null;
  }

  /**
   * What levels show on each unicorn: the sparkles it wears (drifting off it, twinkling at its
   * hooves as it walks) and its mane's shimmer, while it has them on. A level-up's celebration: as
   * it begins, a rear-up and a toss of its head, and bursts of its sparkle colour (a rainbow's, for
   * a rung with `rainbow`) round it till the swap; at the swap, a poof round what its card frames
   * as the reward goes on. Test hooks: <body>'s data-rear is there while a unicorn rears up,
   * data-gleam while a gleam sweeps through a mane, and data-swapped once a level-up's reward is on.
   */
  #levels(state: GameState, dtS: number): void {
    const wearing = new Map(state.unicorns.map((u) => [u.look, u]));
    for (const figure of this.#figures.values()) {
      const unicorn = figure.shown ? wearing.get(figure.model.look) : undefined;
      figure.trail.update(figure.model, unicorn?.sparkles === true, dtS, this.#camera);
      if (!figure.shown) figure.trail.clear();
      figure.model.shimmer(unicorn?.shimmer ? this.#data.levels.shimmer : null);
      figure.rainbow.update(dtS, this.#camera);
    }
    const up = state.levelUp;
    const seen = up ? `${String(up.index)}:${String(up.level)}` : null;
    const figure = up ? this.#figure(state.unicorns[up.index]?.look) : undefined;
    const { burst, swapS, swap } = this.#data.levels.celebration;
    const fresh = seen !== this.#levelSeen;
    this.#levelSeen = seen;
    if (up && figure) {
      const rung = this.#data.levels.ladder[up.level - 2];
      const pops = rung?.rainbow ? figure.rainbow : figure.sparkles;
      if (fresh) {
        figure.model.rear();
        figure.model.toss();
        this.#burstS = burst.everyS;
        this.#poofed = false;
      }
      this.#burstS += dtS;
      if (up.s < swapS && this.#burstS >= burst.everyS) {
        this.#burstS = 0;
        // Round its head and its middle by turns, so the whole of it sparkles.
        const head = figure.model.foreheadPosition(new THREE.Vector3());
        const middle = figure.model.root.localToWorld(new THREE.Vector3(0, 0.9, 0));
        const at = Math.floor(up.s / burst.everyS) % 2 === 0 ? head : middle;
        pops.burst(at, burst.scale, burst.count);
      }
      // The swap: a poof round the new thing as it goes on.
      const reward = rewardOf(up.level, this.#data);
      if (reward && up.s >= swapS && !this.#poofed) {
        this.#poofed = true;
        const { part } = this.#data.levels.card.focus[reward.kind];
        const box = new THREE.Box3().setFromPoints(figure.model.focusPoints(part));
        const at = figure.model.root.localToWorld(box.getCenter(new THREE.Vector3()));
        pops.burst(at, swap.scale, swap.count);
      }
    }
    const flag = (name: string, on: boolean): void => {
      if (on !== document.body.hasAttribute(`data-${name}`))
        document.body.toggleAttribute(`data-${name}`, on);
    };
    const figures = [...this.#figures.values()].filter((f) => f.shown);
    flag(
      'rear',
      figures.some((f) => f.model.rearing),
    );
    flag(
      'gleam',
      figures.some((f) => f.model.gleaming),
    );
    flag('swapped', up !== null && up.s >= swapS);
  }

  /**
   * Stands each of her unicorns where the state says, walking, drinking, eating or drooping; the
   * wild one at the fence where it waits, or partway through its hop over (the rules say where);
   * and puts away any unicorn that isn't out.
   */
  #placeUnicorns(state: GameState, dtS: number): void {
    for (const figure of this.#figures.values()) figure.shown = false;
    if (this.#inside && state.stable) {
      this.#placeInside(state, state.stable, dtS);
      return;
    }
    // Out of the barn: next time in, the view starts at the mirror and the plates are drawn anew.
    this.#pan = 0;
    this.#panTo = 0;
    this.#focused = null;
    this.#drag = null;
    this.#stepped.clear();
    this.#plates.length = 0;
    const classmate = this.#mode === 'school' ? state.lesson?.classmate : undefined;
    for (const [index, unicorn] of state.unicorns.entries()) {
      const figure = this.#figure(unicorn.look);
      if (!figure) continue;
      figure.shown = true;
      figure.model.hop(null);
      if (unicorn.look === classmate) {
        // In class, beside her desk (where the rules keep it, it's waiting on the ranch).
        const { at, heading } = this.#classroom.unicornPlace;
        figure.body.place(at, heading, dtS);
        figure.model.move(0);
        figure.model.droop(false);
        continue;
      }
      // A foal's the plush model shrunk, a size for each step of growing up, popping up to the
      // next (queue 26); and tapped, it hops, turned to her.
      const foal = state.foals.find((f) => f.look === unicorn.look && !f.grown);
      figure.model.root.scale.setScalar(this.#grow(unicorn.look, foal, dtS));
      const hop = foal?.reactS == null ? null : foal.reactS / this.#data.foals.hop.seconds;
      const lift = hop === null ? 0 : 4 * this.#data.foals.hop.height * hop * (1 - hop);
      const heading = hop === null ? unicorn.heading : headingTo(unicorn.at, state.hero.at);
      if (hop !== null) figure.model.lean(this.#hero.root.position.clone().setY(0.9));
      // At their wedding, the couple step in for the garland and the nuzzle, and back out.
      const { at, rubbing } = this.#weddingStep(state, unicorn, figure, dtS);
      const moved = figure.body.place(at, heading, dtS, lift);
      // (Rubbing, it leans in and back on its hooves: no steps.)
      figure.model.move(dtS > 0 && hop === null && !rubbing ? moved / dtS : 0);
      // At the trough with water, it drinks (its head down in it, lapping); at the manger with hay,
      // it eats (its muzzle in the hay, chewing). Thirsty or hungry otherwise, it droops (waiting
      // by an empty trough or manger too), except while she's caring for it.
      const drinking = unicorn.drinking && state.trough > 0;
      const eating = unicorn.eating && state.manger > 0;
      figure.model.drink(
        drinking ? this.#trough.surface(state.trough) : eating ? this.#hay.top(state.manger) : null,
      );
      // Born at a wedding, a foal pops up from nothing (`beats.bornS`), as its parents step apart
      // from over it.
      const w = state.wedding;
      if (w?.phase === 'reveal' && w.foal === unicorn.look) {
        const born = Math.min(1, w.s / this.#data.wedding.beats.bornS);
        figure.model.root.scale.multiplyScalar(Math.max(0.001, born * born * (3 - 2 * born)));
      }
      const needy =
        isThirsty(unicorn, this.#data) ||
        isHungry(unicorn, this.#data) ||
        unicorn.drinking ||
        unicorn.eating;
      const marrying = inWedding(state, unicorn.look);
      figure.model.droop(needy && !drinking && !eating && state.caring !== index && !marrying);
    }
    const wild = state.wild;
    const figure = this.#figure(wild?.look);
    if (!wild || !figure) return;
    figure.shown = true;
    const pose = wildPose(wild, this.#data);
    figure.model.hop(pose.t);
    const moved = figure.body.place(pose.at, pose.heading, dtS, pose.lift);
    figure.model.move(dtS > 0 && pose.t === null ? moved / dtS : 0);
    figure.model.drink(null);
    figure.model.droop(false);
  }

  /**
   * How big a unicorn's drawn: a grown one full size; a foal at its growing-up step's size, easing
   * up to a new one over `growth.popS` with a little overshoot (a pop, not a creep).
   */
  #grow(look: string, foal: { ageS: number } | undefined, dtS: number): number {
    const target = foal ? foalSize(foal, this.#data) : 1;
    const shown = this.#sizes.get(look);
    if (shown === undefined || shown.to === target) {
      if (shown === undefined) this.#sizes.set(look, { from: target, to: target, s: Infinity });
      const s = shown ? shown.s + dtS : Infinity;
      const size = shown ? popTo(shown.from, target, s / this.#data.foals.growth.popS) : target;
      if (shown) shown.s = s;
      return size;
    }
    const was = popTo(shown.from, shown.to, shown.s / this.#data.foals.growth.popS);
    this.#sizes.set(look, { from: was, to: target, s: 0 });
    // Test hook: <body>'s data-foal-size is the step the last foal to grow is at.
    if (foal) document.body.dataset['foalSize'] = String(sizeStep(foal, this.#data));
    return was;
  }

  /** The grown-up card's window, to draw the foal that's just grown up in. */
  showGrownCard(window: HTMLElement): void {
    this.#grownWindow = window;
  }

  /** The window a family photo opened big shows in, and the snap's at a wedding. */
  showPhotoCards(photo: HTMLElement, snap: HTMLElement): void {
    this.#photoWindow = photo;
    this.#snapWindow = snap;
  }

  /**
   * At a wedding's family photo: once it's taken (the flash), it's drawn once from its saved copy,
   * for the snap's card; thrown away when the wedding's over. Test hook: <body>'s data-snapped is
   * set once it's drawn.
   */
  #snap(state: GameState): void {
    const photo = state.wedding?.phase === 'snap' ? state.photos[state.photos.length - 1] : null;
    const taken = photo && state.wedding && state.wedding.s >= this.#data.wedding.snap.lineUpS;
    if (taken && this.#snapped?.photo !== photo) {
      this.#snapped?.target?.dispose();
      const snapped: { photo: FamilyPhoto; target: THREE.WebGLRenderTarget | null } = {
        photo,
        target: null,
      };
      this.#snapped = snapped;
      void this.#studio.draw(this.#renderer, photo).then((target) => {
        if (this.#snapped !== snapped) {
          target.dispose();
          return;
        }
        snapped.target = target;
        document.body.dataset['snapped'] = '';
      });
    } else if (!state.wedding && this.#snapped) {
      this.#snapped.target?.dispose();
      this.#snapped = null;
      delete document.body.dataset['snapped'];
    }
  }

  /** The photo on her wall within `photos.wall.tapPx` of a tap there (the nearest), or null. */
  #photoNear(clientX: number, clientY: number): number | null {
    const reach = this.#data.photos.wall.tapPx * this.#unit;
    let best: number | null = null;
    let nearest = reach;
    for (let index = 0; index < (this.#state?.photos.length ?? 0); index++) {
      const at = this.photoOnScreen(index);
      if (!at) continue;
      const d = Math.hypot(at[0] - clientX, at[1] - clientY);
      if (d <= nearest) {
        nearest = d;
        best = index;
      }
    }
    return best;
  }

  /**
   * Where a photo on her wall is on the screen (its middle), while she's in her room, for tests.
   */
  photoOnScreen(index: number): [number, number] | null {
    if (!this.#atHome) return null;
    const at = this.#photoWall.frameAt(index, new THREE.Vector3());
    return at ? this.#screenOfPoint(at) : null;
  }

  /**
   * Where one of a couple is drawn at their wedding, in its beats (`wedding.beats`): where the
   * rules stand it for the vows (well apart, facing the other); stepped in and to its own right
   * for the garland and the nuzzle, so their heads pass and their necks lie side by side, its head
   * leaning to the other's neck, cheek to cheek; rubbing along the other's neck for the nuzzle
   * (`wedding.nuzzle`: sliding in and back, its head dipping and lifting, its eyes closed); still
   * so through the hearts; and back out as their foal pops between them. It steps at a walk's pace (`beats.stepS` a step), from wherever it's got
   * to, so a quick tap on the garland never makes it jump; and once the wedding's over it steps
   * back to where the rules have it. Anyone else, where the rules say.
   */
  #weddingStep(
    state: GameState,
    unicorn: GameState['unicorns'][number],
    figure: Figure,
    dtS: number,
  ): { at: Point; rubbing: boolean } {
    const w = state.wedding;
    const [inWas, sideWas] = this.#stepIn.get(unicorn.look) ?? [0, 0];
    const other = w
      ? state.unicorns.find((u) => u.look !== unicorn.look && w.picked.includes(u.look))
      : undefined;
    const marrying = w !== null && other !== undefined && inWedding(state, unicorn.look);
    const { places, beats, nuzzle, snap } = this.#data.wedding;
    // (Still cheek to cheek, the garland round them both, as the hearts swirl: they step apart
    // as their foal pops, the garland gone; Brandon, Dec 10. For the family photo they step in
    // closer to their foal, turned out to her.)
    const cheek =
      marrying && (w.phase === 'garland' || w.phase === 'nuzzle' || w.phase === 'hearts');
    const apart =
      !marrying || w.phase === 'walk' || w.phase === 'vows'
        ? places.apart
        : cheek
          ? beats.cheek.apart
          : w.phase === 'snap'
            ? snap.apart
            : beats.pop;
    const inWant = (places.apart - apart) / 2;
    const sideWant = cheek ? beats.cheek.side : 0;
    // A step's worth of the furthest step in (and to the side), a frame.
    const step = (was: number, want: number, furthest: number): number =>
      was + Math.sign(want - was) * Math.min(Math.abs(want - was), (furthest / beats.stepS) * dtS);
    const stepIn = step(inWas, inWant, (places.apart - beats.cheek.apart) / 2);
    const stepSide = step(sideWas, sideWant, Math.abs(beats.cheek.side));
    if (stepIn === 0 && stepSide === 0) this.#stepIn.delete(unicorn.look);
    else this.#stepIn.set(unicorn.look, [stepIn, stepSide]);
    // Cheek to cheek, its head leans in toward the other (to where the other's shoulders stand,
    // its neck held steady: a sway would put one's head through the other's); otherwise straight.
    // (In and to its right are toward the other, where the rules stand it: the way it faces, but
    // for the photo, turned out to her.)
    const toward = other
      ? Math.atan2(other.at[0] - unicorn.at[0], other.at[1] - unicorn.at[1])
      : unicorn.heading;
    const [sin, cos] = [Math.sin(toward), Math.cos(toward)];
    if (cheek) {
      const ahead = inWant + nuzzle.lean;
      const across = -beats.cheek.side;
      figure.model.lean(
        new THREE.Vector3(
          unicorn.at[0] + sin * ahead - cos * across,
          figure.model.root.position.y + 1.2,
          unicorn.at[1] + cos * ahead + sin * across,
        ),
      );
    } else if (marrying) figure.model.straighten();
    if (marrying || this.#stepIn.has(unicorn.look)) figure.model.steady(cheek);
    // The nuzzle: it rubs along the other's neck, in and back, its head dipping as it goes in and
    // lifting as it comes back (the first of them; the other lifting, then dipping), eyes closed.
    const rubS = marrying && w.phase === 'nuzzle' ? w.s - nuzzle.afterS : -1;
    const whole = nuzzle.rubs * nuzzle.rubS;
    const rubbing = rubS >= 0 && rubS <= whole;
    let rub = 0;
    if (rubbing) {
      // (Easing in over its first half rub and out over its last.)
      const edge = Math.min(1, rubS / (nuzzle.rubS / 2), (whole - rubS) / (nuzzle.rubS / 2));
      rub = edge * edge * (3 - 2 * edge) * Math.sin((rubS / nuzzle.rubS) * Math.PI * 2);
      figure.model.content();
    }
    const first = w?.picked[0] === unicorn.look;
    if (marrying) {
      figure.model.rub(THREE.MathUtils.degToRad(nuzzle.dipDeg) * rub * (first ? 1 : -1));
    } else if (this.#stepIn.has(unicorn.look)) figure.model.rub(0);
    const forward = stepIn + nuzzle.slide * rub;
    if (forward === 0 && stepSide === 0) return { at: unicorn.at, rubbing };
    // In along the way it faces (toward the other, at the wedding), and to its own right.
    return {
      at: [
        unicorn.at[0] + sin * forward - cos * stepSide,
        unicorn.at[1] + cos * forward + sin * stepSide,
      ],
      rubbing,
    };
  }

  /**
   * Inside the stable (queue 10): the one at the mirror stands facing it; each resting stands in its
   * stall facing out (or out in front of it, stepped forward, its door swung open); and a swap plays
   * where the rules say (the one going out trotting to the door, the one coming in walking to its
   * stall). Her others out stay out on the ranch. Standing still, heads up. (The rules keep
   * the one at the mirror on the ranch if it's out; this is only where it's drawn while she's in
   * here, and the ranch can't be seen.) The view slides along the stall row to the one she tapped.
   */
  #placeInside(state: GameState, stable: StableState, dtS: number): void {
    const { spots, stalls, camera } = this.#data.stable;
    const swap = stable.swap;
    const places = swap ? swapPlaces(swap, this.#data) : null;
    const resting = inStalls(state);
    this.#room.showStalls(stallsBuilt(state, this.#data));
    const ease = 1 - Math.exp(-dtS / spots.stepS);
    const stand = (look: string, at: Point, heading: number, speed = 0): void => {
      const figure = this.#figure(look);
      if (!figure) return;
      figure.shown = true;
      figure.model.hop(null);
      figure.body.place(this.#room.ground(at), heading, dtS, this.#room.floor);
      figure.model.move(speed);
      figure.model.drink(null);
      figure.model.droop(false);
    };
    for (const [index, unicorn] of resting.entries()) {
      const look = unicorn.look;
      // Stepped forward (she tapped it), it eases out in front of its stall; else back in.
      const was = this.#stepped.get(look) ?? 0;
      const out = was + ((stable.forward === look ? 1 : 0) - was) * ease;
      this.#stepped.set(look, out);
      const away = look === stable.who || (swap?.stall === index && swap.in === look);
      const door = this.#stallDoors[index] ?? 0;
      const open = away || swap?.stall === index ? 1 : out > 0.02 ? 1 : 0;
      this.#stallDoors[index] = door + (open - door) * ease;
      this.#room.openDoor(index, this.#stallDoors[index] ?? 0);
      if (swap?.in === look && places?.in) {
        stand(look, places.in.at, places.in.heading, places.in.speed);
        continue;
      }
      if (look === stable.who) continue;
      const [x, z] = stallSpot(index, false, this.#data);
      stand(look, [x, z + spots.forward * out], spots.stall.yaw);
    }
    // Empty stalls' doors swing shut.
    for (let index = resting.length; index < stalls.most; index++) {
      const door = this.#stallDoors[index] ?? 0;
      this.#stallDoors[index] = door * (1 - ease);
      this.#room.openDoor(index, this.#stallDoors[index] ?? 0);
    }
    const mirror = atMirror(state);
    if (mirror && mirror.look !== swap?.in) {
      stand(mirror.look, spots.mirror.at, spots.mirror.yaw);
    }
    if (swap && places?.out) stand(swap.out, places.out.at, places.out.heading, places.out.speed);
    // Her others out are on the ranch, drawn where they are (the room's walls hide it), so their
    // tabs' portraits still show them.
    for (const unicorn of state.unicorns) {
      const figure = this.#figure(unicorn.look);
      if (!figure || figure.shown) continue;
      figure.shown = true;
      figure.model.hop(null);
      figure.body.place(unicorn.at, unicorn.heading, dtS);
      figure.model.move(0);
    }
    // Along the row (Brandon, Dec 10): she swipes it (see `listen`), and let go it settles on a
    // stop; a stall she taps (or the one a swap's at) slides to the middle; an arrow moves a stop.
    const built = stallsBuilt(state, this.#data);
    const half = this.#rowHalf();
    const focus = stable.forward ?? (swap ? `swap ${swap.out}` : null);
    if (focus !== this.#focused) {
      this.#focused = focus;
      const at = stable.forward !== null ? stallOf(state, stable.forward) : (swap?.stall ?? -1);
      if (at >= 0) this.#panTo = panToStall(at, built, half, this.#data);
    }
    const range = panRange(built, half, this.#data);
    const drag = this.#drag;
    if (drag?.swiping) {
      this.#pan = Math.min(range.max, Math.max(range.min, this.#pan));
      this.#panTo = this.#pan;
    } else {
      this.#panTo = Math.min(range.max, Math.max(range.min, this.#panTo));
      this.#pan += (this.#panTo - this.#pan) * (1 - Math.exp(-dtS / camera.pan.easeS));
      // The last few millimetres all at once: settled is settled.
      if (Math.abs(this.#panTo - this.#pan) < 0.01) this.#pan = this.#panTo;
    }
  }

  /** Half the width (m) the room view shows across the stall row, as the camera is now. */
  #rowHalf(): number {
    const { camera, stalls } = this.#data.stable;
    const depth = camera.inside.eye[2] - stalls.z;
    return depth * Math.tan(THREE.MathUtils.degToRad(this.#camera.fov) / 2) * this.#camera.aspect;
  }

  /**
   * A finger goes down on the barn's room (or on one of the row's arrows: a swipe can start
   * anywhere), at `x` (CSS px), at `t` (ms, the event's time): it may swipe the stall row.
   */
  rowDragStart(x: number, t: number): void {
    const state = this.#state;
    this.#drag =
      this.#mode === 'stable' && state?.stable && !state.resting
        ? { x0: x, pan0: this.#pan, swiping: false, at: this.#pan, t, speed: 0 }
        : null;
  }

  /**
   * The finger moves: once it's gone `pan.swipePx` it's a swipe, and the row follows it (dragged
   * right, the view goes on along the row, leftward).
   */
  rowDragMove(x: number, t: number): void {
    const drag = this.#drag;
    if (!drag) return;
    const dx = x - drag.x0;
    if (Math.abs(dx) >= this.#data.stable.camera.pan.swipePx) drag.swiping = true;
    if (!drag.swiping) return;
    const perPx = (2 * this.#rowHalf()) / Math.max(1, this.canvas.clientWidth);
    const pan = drag.pan0 - dx * perPx;
    const dt = (t - drag.t) / 1000;
    if (dt > 0) drag.speed = drag.speed * 0.3 + ((pan - drag.at) / dt) * 0.7;
    drag.at = pan;
    drag.t = t;
    this.#pan = pan;
  }

  /**
   * The finger lifts (at `t`, ms): after a swipe the row settles, carried on a little if it was
   * flicked (a finger held still first isn't), on a stall in the middle of the view. Whether it
   * was a swipe (then it's never a tap).
   */
  rowDragEnd(t: number): boolean {
    const drag = this.#drag;
    this.#drag = null;
    const state = this.#state;
    if (!drag?.swiping || !state) return false;
    const speed = t - drag.t > 120 ? 0 : drag.speed;
    const built = stallsBuilt(state, this.#data);
    this.#panTo = settleRow(this.#pan, speed, built, this.#rowHalf(), this.#data);
    return true;
  }

  /** In the barn's room view, the state the stall row's arrows show (see `rowArrows`), or null. */
  get rowArrows(): { left: boolean; right: boolean } | null {
    const state = this.#state;
    if (this.#mode !== 'stable' || !state?.stable || state.resting) return null;
    return rowArrows(this.#panTo, stallsBuilt(state, this.#data), this.#rowHalf(), this.#data);
  }

  /** A tap on an arrow: the stall row slides one stop that way. */
  rowStep(way: 'left' | 'right'): void {
    const state = this.#state;
    if (this.#mode !== 'stable' || !state?.stable) return;
    const built = stallsBuilt(state, this.#data);
    this.#panTo = nextStop(this.#panTo, way, built, this.#rowHalf(), this.#data);
  }

  /**
   * For tests: how far along the row the view is (m), where it's going, and the stall in the middle
   * of the view, whole on the screen (its index), or null if none is.
   */
  rowView(): { pan: number; to: number; middle: number | null } | null {
    const state = this.#state;
    if (this.#mode !== 'stable' || !state) return null;
    const { stalls } = this.#data.stable;
    const half = this.#rowHalf();
    const middle = rowMiddle(this.#pan, this.#data);
    let centred: number | null = null;
    for (let i = 0; i < stallsBuilt(state, this.#data); i++) {
      const x = stallX(stalls, i);
      const whole = x - stalls.apart / 2 >= middle - half && x + stalls.apart / 2 <= middle + half;
      if (whole && Math.abs(x - middle) < stalls.apart * 0.1) centred = i;
    }
    return { pan: this.#pan, to: this.#panTo, middle: centred };
  }

  /**
   * Each unicorn's thought bubble: what it needs, over its head, on for a few seconds and off for a
   * few while its needs last (from when they began), a picture at a time, taking turns. (A wild one
   * at the fence needs nothing of hers yet.)
   */
  #think(state: GameState, dtS: number): void {
    for (const [index, unicorn] of state.unicorns.entries()) {
      const figure = this.#figure(unicorn.look);
      if (!figure) continue;
      // In class, it's listening to the owl: no bubbles.
      // (Nor at its wedding.)
      const quiet = this.#mode === 'school' || inWedding(state, unicorn.look);
      const list = quiet ? [] : thoughts(state, index, this.#data);
      // Timed from when it began needing anything; the pictures take turns while needs last.
      if (list.length === 0) figure.needS = -1;
      else if (figure.needS < 0) figure.needS = 0;
      else figure.needS += dtS;
      figure.thinking = thoughtAt(list, figure.needS, this.#data);
      const head = figure.model.foreheadPosition(new THREE.Vector3());
      // Over its head in the world in every view, so it's seen only when the unicorn is; but
      // petting it, its head's a metre from the camera and anywhere above it is off the screen, so
      // there the bubble's pinned to a set spot on the screen instead. Smaller and lower over its
      // head in the other close-up views (the unicorn's right there when it matters); full size
      // over its head on the ranch.
      const pinned = this.#mode === 'care' && state.caring === index;
      const placement = pinned ? 'pinned' : this.#close ? 'near' : 'far';
      figure.bubble.update(figure.thinking, head, this.#camera, placement, dtS);
    }
    // The wild one at the fence: the apple it loves best, on the same schedule (pinned to the
    // screen while she's feeding it, as petting her own).
    const wild = this.#figure(state.wild?.look);
    if (state.wild && wild) {
      const list = wildThoughts(state);
      if (list.length === 0) wild.needS = -1;
      else if (wild.needS < 0) wild.needS = 0;
      else wild.needS += dtS;
      wild.thinking = thoughtAt(list, wild.needS, this.#data);
      const head = wild.model.foreheadPosition(new THREE.Vector3());
      const pinned = this.#mode === 'care' && state.befriending;
      const placement = pinned ? 'pinned' : this.#close ? 'near' : 'far';
      wild.bubble.update(wild.thinking, head, this.#camera, placement, dtS);
    }
  }

  /**
   * A wild one's introduction: its sparkles round its head every `intro.sparkleEveryS` once the
   * camera's in on it (the frame and its name are the page's: see main.ts).
   */
  #introduce(state: GameState, dtS: number): void {
    const figure = this.#figure(state.intro?.look);
    if (!figure || this.#mode !== 'intro' || this.#swoopS < this.#data.camera.swoopS) {
      this.#introSparkleS = Infinity;
      return;
    }
    this.#introSparkleS += dtS;
    if (this.#introSparkleS < this.#data.wild.intro.sparkleEveryS) return;
    this.#introSparkleS = 0;
    figure.sparkles.burst(figure.model.foreheadPosition(new THREE.Vector3()), 1.6, 6);
  }

  /**
   * A wild one's introduction card, over the ranch just drawn, once the camera's in on it: the
   * bands behind it, and it (and its sparkles) on top, centred on the point `card.centre` of the
   * way from its forehead down to its hooves. Test hook: <body>'s data-intro-card while all its
   * bands are in place.
   */
  #drawCard(state: GameState): void {
    const figure = this.#figure(state.intro?.look);
    if (!figure || !state.intro || this.#mode !== 'intro') {
      this.#card.feature([], this.#lights);
      delete document.body.dataset['introCard'];
      return;
    }
    const { seconds, card } = this.#data.wild.intro;
    this.#card.feature([figure.model.root, figure.sparkles.group], this.#lights);
    const forehead = figure.model.foreheadPosition(new THREE.Vector3());
    const hooves = figure.model.root.getWorldPosition(new THREE.Vector3());
    const centre = forehead.lerp(hooves, card.centre);
    const s = state.intro.s - this.#data.camera.swoopS;
    const up = this.#card.draw(
      this.#renderer,
      this.#scene,
      this.#camera,
      centre,
      s,
      seconds - state.intro.s,
    );
    if (up) document.body.dataset['introCard'] = '';
    else delete document.body.dataset['introCard'];
  }

  /** What the wild one at the fence's thought bubble shows now, if anything (for the test hook). */
  get wildThinking(): Thought | null {
    return this.#figure(this.#state?.wild?.look)?.thinking ?? null;
  }

  /** What her first unicorn's thought bubble shows now, if anything (for the page's test hook). */
  get thinking(): Thought | null {
    return this.thinkingOf(0);
  }

  /** What one of her unicorns' thought bubbles shows now, if anything (its index). */
  thinkingOf(index: number): Thought | null {
    return this.#figure(this.#state?.unicorns[index]?.look)?.thinking ?? null;
  }

  /**
   * Draws each of her unicorns' live portraits under these elements (each a window in its tab, in
   * the order of her unicorns).
   */
  showPortraits(windows: HTMLElement[]): void {
    this.#portraitWindows = windows;
  }

  /**
   * The apple in her hand, drawn where she holds it, and the ring round the unicorn's mouth glowing
   * while it's there (let go now, it takes it); an apple she's fed going into its mouth.
   */
  #feeding(dtS: number): void {
    const camera = this.#camera;
    // Only an apple she's carrying from the tray is drawn: otherwise it's in her basket.
    const apple = this.#carrying ? this.#heldApple : null;
    this.#treat.hold(apple, this.#applePoint, camera);
    const mouth = this.#mouth();
    const over =
      apple !== null &&
      this.#finger !== null &&
      atMouth(point3(this.#applePoint), point3(mouth), this.#data);
    this.#treat.glow(over, mouth, camera, dtS);
    this.#treat.update(dtS, camera);
  }

  /**
   * Her hand moving on the unicorn is stroking: the time is handed to the rules (which give the
   * hearts), and a unicorn that's full of love sparkles instead, and leans into it all the same.
   */
  #stroking(state: GameState, dtS: number): void {
    if (!this.#rubbing(state) || state.caring === null) return;
    this.#input?.stroke(dtS);
    const near = this.#near(state);
    near?.model.content();
    if (!isFull(state, state.caring)) return;
    this.#sparkleS += dtS;
    if (this.#sparkleS >= this.#data.scene.sparkles.everyS) {
      this.#sparkleS = 0;
      near?.sparkles.burst(this.#touched);
    }
  }

  /**
   * Her hand (or her brush) rubbing the unicorn she's caring for: on it as drawn, her finger moved
   * within `care.pet.gapS`. Petting and brushing both count this time (Brandon, Dec 13: brushing
   * "should use whatever petting uses, that's a good timer"), however far or wildly her hand went.
   */
  #rubbing(state: GameState): boolean {
    const gapMs = this.#data.care.pet.gapS * 1000;
    return (
      this.#mode === 'care' &&
      this.#onUnicorn &&
      performance.now() - this.#movedAtMs < gapMs &&
      state.caring !== null
    );
  }

  /**
   * Her brush moving on the unicorn is brushing: the time is handed to the rules (which smooth its
   * tangles and give the hearts, on petting's timer: see `#rubbing`), and where it touches wisps of
   * hair flick off while it's tangled (every `brush.tufts.everyS`), its sparkles once it's smooth
   * (every `brush.sparkles.everyS`: brushing it is fun even then). It leans into it, eyes happily
   * shut. Only where she sees it touching counts.
   */
  #brushing(state: GameState, dtS: number): void {
    if (this.#rubbing(state)) this.#input?.brush(dtS);
    const finger = this.#finger;
    const on = this.#mode === 'care' && this.#onUnicorn && state.caring !== null ? finger : null;
    const was = this.#brushFinger;
    this.#brushFinger = on ? { ...on } : null;
    // Her finger moved on it since the last frame (a finger held still isn't brushing, even as it
    // breathes under it).
    if (!on || !was || (on.x === was.x && on.y === was.y)) return;
    const near = this.#near(state);
    near?.model.content();
    const unicorn = state.caring === null ? undefined : state.unicorns[state.caring];
    const { sparkles, tufts } = this.#data.scene.brush;
    const tangled = unicorn !== undefined && brushThrows(unicorn) === 'tufts';
    this.#brushS += dtS;
    if (this.#brushS >= (tangled ? tufts.everyS : sparkles.everyS)) {
      this.#brushS = 0;
      if (tangled) {
        // From under the brush (Brandon: "below the brush on the z index"): just off the coat,
        // behind the brush and her hand, at its head's far edge from her hand, so they fly out from
        // under it (from the middle of it, they fell unseen behind her hand and sleeve). They fly
        // on that way, fanned either side and tipped a little out from the coat (not into it).
        const { length } = this.#data.scene.brush;
        const { back, fingers } = this.#hand;
        const root = this.#touched
          .clone()
          .addScaledVector(back, tufts.toward)
          .addScaledVector(fingers, length / 2 + tufts.edge);
        const ahead = fingers.clone().addScaledVector(back, tufts.fly.out).normalize();
        const side = new THREE.Vector3().crossVectors(back, fingers).normalize();
        const { part, share } = this.#touchedHair;
        const own = this.#looks.get(unicorn.look);
        const colour = tuftColour(unicorn.look, part, share, this.#data, own);
        near?.tufts.burst(root, 1, tufts.count, 1, colour, { ahead, side, fan: tufts.fly.fan });
        this.#tuftColour = String(colour);
        this.#tuftPart = part;
        this.#tuftBursts++;
      } else {
        near?.brushed.burst(this.#touched);
        this.#brushBursts++;
      }
    }
  }

  /**
   * Brushed full: a shimmer of its sparkles sweeps through it, from its nose up its face and along
   * its mane to its back (`brush.shimmer.path`, in its own frame, a little toward her so it shows
   * in front), a burst at each point in turn over `shimmer.seconds`.
   */
  #shimmer(state: GameState, dtS: number): void {
    const unicorn = state.caring === null ? undefined : state.unicorns[state.caring];
    // Brushed smooth just now, while she's with it (not one that was smooth as she came up).
    const seen = this.#tanglesSeen;
    const now =
      state.caring === null || !unicorn ? null : { index: state.caring, tangles: unicorn.tangles };
    if (now && seen?.index === now.index && seen.tangles > 0 && now.tangles <= 0) {
      this.#sweep = { s: 0, lit: 0 };
      this.#shimmers++;
    }
    this.#tanglesSeen = now;
    const sweep = this.#sweep;
    const near = this.#near(state);
    if (!sweep) return;
    if (!near || this.#mode !== 'care') {
      this.#sweep = null;
      return;
    }
    const { shimmer } = this.#data.scene.brush;
    const root = near.model.root;
    const toHer = this.#camera.position.clone().sub(root.position).setY(0).normalize();
    // Its nose and forehead where they're drawn (its head's turned to her), then down its neck.
    const points = [
      near.model.nosePosition(new THREE.Vector3()),
      near.model.foreheadPosition(new THREE.Vector3()),
      ...shimmer.path.map(([along, up]) =>
        root.localToWorld(new THREE.Vector3(0, up, along)).addScaledVector(toHer, 0.15),
      ),
    ];
    sweep.s += dtS;
    const due = Math.min(
      points.length,
      Math.floor((sweep.s / shimmer.seconds) * points.length) + 1,
    );
    for (; sweep.lit < due; sweep.lit++) {
      const at = points[sweep.lit];
      if (at) near.brushed.burst(at, shimmer.size, shimmer.count);
    }
    // Over once its last sparkles have flown.
    if (sweep.s >= shimmer.seconds + this.#data.scene.brush.sparkles.seconds) this.#sweep = null;
  }

  /**
   * When a unicorn's hearts go up, hearts pop up from where her hand is on it (not for the hearts
   * it already had when the game loaded). When the one she's with becomes full of love, one big
   * heart pops over its head and it tosses its head, happy. The wild one at the fence, fed its
   * favourite, pops hearts from its mouth and wiggles.
   */
  #petted(state: GameState): void {
    // Stepping out to meet her: a happy toss of its head, as it sets off.
    for (const unicorn of state.unicorns) {
      const figure = this.#figure(unicorn.look);
      if (!figure) continue;
      if (unicorn.pace > 1 && figure.pace <= 1) figure.model.toss();
      figure.pace = unicorn.pace;
    }
    const given = state.unicorns.map((u) => u.hearts);
    const seen = this.#heartsSeen;
    this.#heartsSeen = given;
    const full = state.caring !== null && isFull(state, state.caring);
    const filled = full && !this.#fullSeen;
    this.#fullSeen = full;
    const fed = this.#fed;
    this.#fed = null;
    const near = this.#near(state);
    const { care, count } = this.#data.scene.hearts;
    // Fed an apple: hearts from its mouth, a burst for each heart it gave (its favourite's three
    // show as more), its eyes happily shut, and for its favourite a happy wiggle.
    const gulped = (from: { at: THREE.Vector3; loved: boolean }, hearts: number): void => {
      this.#hearts.burst(from.at, care, count * hearts);
      near?.model.content();
      if (from.loved) near?.model.wiggle();
    };
    const wildHearts = state.wild?.hearts ?? null;
    const wildBefore = this.#wildHeartsSeen;
    this.#wildHeartsSeen = wildHearts;
    if (fed && state.befriending && wildHearts !== null && wildBefore !== null) {
      if (wildHearts > wildBefore) gulped(fed, wildHearts - wildBefore);
    }
    if (!seen) return;
    for (const [index, hearts] of given.entries()) {
      const before = seen[index] ?? hearts;
      if (hearts <= before) continue;
      if (fed && state.caring === index) gulped(fed, hearts - before);
      // Stroked or brushed, from her hand (a burst for each heart);
      // otherwise (a good drink) from over its head.
      else if (state.caring === index) {
        this.#hearts.burst(this.#touched, care, count * (hearts - before));
      } else {
        const figure = this.#figure(state.unicorns[index]?.look);
        if (figure) this.#hearts.burst(figure.model.foreheadPosition(new THREE.Vector3()));
      }
    }
    if (filled && near) {
      const { full, fullAbove, fullToward, fullRise } = this.#data.scene.hearts;
      const at = near.model.foreheadPosition(new THREE.Vector3());
      at.lerp(this.#camera.position, fullToward).setY(at.y + fullAbove);
      this.#hearts.burst(at, full, 1, fullRise);
      near.model.toss();
    }
  }

  /** Where a point on the ranch (x, z, this high) is on the screen, in CSS pixels. */
  screenOf(at: Point, height = 0.8): [number, number] {
    const rect = this.canvas.getBoundingClientRect();
    const p = new THREE.Vector3(at[0], height, at[1]).project(this.#camera);
    return [rect.left + ((p.x + 1) / 2) * rect.width, rect.top + ((1 - p.y) / 2) * rect.height];
  }

  /**
   * The unicorns on the screen (her own, and a wild one at the fence), by name in the herd: their
   * middles in the camera's view, in front of it (so the voice knows who she'd hear).
   */
  /** The buildings that invite her (queue 40) on the screen now: their middles in view. */
  buildingsOnScreen(): InviteId[] {
    if (this.#mode !== 'follow') return [];
    return inviteIds.filter((id) => {
      const { at, size } = this.#data.ranch.spots[id];
      const p = new THREE.Vector3(at[0], size[1] / 2, at[1]).project(this.#camera);
      return Math.abs(p.x) <= 1 && Math.abs(p.y) <= 1 && Math.abs(p.z) <= 1;
    });
  }

  onScreen(state: GameState): Set<string> {
    const seen = new Set<string>();
    const all = state.wild ? [...state.unicorns, state.wild] : state.unicorns;
    for (const { look, at } of all) {
      const p = new THREE.Vector3(at[0], 0.8, at[1]).project(this.#camera);
      if (Math.abs(p.x) <= 1 && Math.abs(p.y) <= 1 && Math.abs(p.z) <= 1) seen.add(look);
    }
    return seen;
  }

  /**
   * Moves the follow camera's lead on a frame (see core/lead.ts): farther ahead laid out sideways,
   * where the screen's wider. A jump (into or out of a room, a test's move) isn't walking.
   */
  #stepLead(at: Point, dtS: number): void {
    const from = this.#leadFrom ?? at;
    this.#leadFrom = at;
    const { camera, scene, walk } = this.#data;
    const [width, height] = this.#size;
    const m = screenShape(width, height, scene.page).wide ? camera.lead.sidewaysM : camera.lead.m;
    const moved: Point = [at[0] - from[0], at[1] - from[1]];
    const jumped = Math.hypot(moved[0], moved[1]) > walk.hero.speed * dtS * 2 + 0.01;
    const step: Point = jumped ? [0, 0] : moved;
    this.#lead = leadStep(this.#lead, step, walk.hero.speed, dtS, m, camera.lead);
  }

  /**
   * Points the camera: up close it eases after Lara from a fixed angle (so the ranch never spins
   * round); as a map it shows the whole ranch. Between the two it swoops, easing in and out.
   */
  #frame(state: GameState, dtS: number): void {
    const { camera } = this.#data;
    const eye = new THREE.Vector3();
    const look = new THREE.Vector3();
    // Every frame, whatever the view, so back to following her it leads the way she's going.
    this.#stepLead(state.hero.at, dtS);
    const unicorn = state.caring === null ? undefined : state.unicorns[state.caring];
    const tapAt = this.#hoseTap;
    if (this.#tour) {
      this.#tourFrame(this.#tour.place, this.#tour.shot);
      return;
    }
    if (this.#mode === 'school') {
      // At her desk in class, looking at the owl over her desk.
      const { eye: e, look: l } = this.#data.school.room;
      this.#classroom.world(...e, eye);
      this.#classroom.world(...l, look);
    } else if (this.#mode === 'map') {
      // The whole of the area she's in.
      this.#mapArea = areaAt(state.hero.at, this.#data);
      const map = camera.map[this.#mapArea];
      eye.set(...map.eye);
      look.set(...map.look);
    } else if (tapAt) {
      // About her eyes, a step back from the tap: at the trough, the valve and the water both in
      // view; in the orchard, the valve and the plots.
      this.#tapView(tapAt, eye, look);
      this.#closeEye.copy(eye);
    } else if (this.#mode === 'plant') {
      // Above the plot and a step back toward the path, looking down into it.
      const [x, z] = seedPlots(this.#data)[state.plot ?? 0] ?? [0, 0];
      const { eye: e, look: l } = camera.plant;
      eye.set(x + e[0], e[1], z + e[2]);
      look.set(x + l[0], l[1], z + l[2]);
      this.#closeEye.copy(eye);
    } else if (this.#mode === 'tree') {
      // A step back from the apple tree, its apples and the basket at its foot in view.
      const { yaw } = this.#data.ranch.spots.tree;
      const at = this.#pickedAt;
      const { eye: e, look: l } = camera.tree;
      const turn = (x: number, z: number): [number, number] => [
        at[0] + x * Math.cos(yaw) + z * Math.sin(yaw),
        at[1] - x * Math.sin(yaw) + z * Math.cos(yaw),
      ];
      const [ex, ez] = turn(e[0], e[2]);
      const [lx, lz] = turn(l[0], l[2]);
      eye.set(ex, e[1], ez);
      look.set(lx, l[1], lz);
      this.#closeEye.copy(eye);
    } else if (this.#mode === 'hay') {
      // About her eyes, a step back from the manger and to its left, the pile on the right.
      const { eye: e, look: l } = camera.hay;
      const [ex, ez] = mangerPoint(e[0], e[2], this.#data);
      const [lx, lz] = mangerPoint(l[0], l[2], this.#data);
      eye.set(ex, e[1], ez);
      look.set(lx, l[1], lz);
      this.#closeEye.copy(eye);
    } else if (this.#mode === 'stable' || this.#mode === 'mirror') {
      // Inside the stable: the room, or up at its mirror.
      const { inside, mirror } = this.#data.stable.camera;
      const view = this.#mode === 'mirror' ? mirror : inside;
      this.#room.point(...view.eye, eye);
      this.#room.point(...view.look, look);
      // Along the stall row, where she's swiped it (or it's settling).
      if (this.#mode === 'stable') {
        eye.x += this.#pan;
        look.x += this.#pan;
      }
    } else if (this.#atHome) {
      // In her room: the whole room, or over her shoulder into her mirror.
      const { inside, mirror } = this.#data.home.camera;
      const [width, height] = this.#size;
      const upright = !screenShape(width, height, this.#data.scene.page).wide;
      const view = this.#mode === 'homeMirror' ? mirror : upright ? inside.upright : inside;
      this.#homeRoom.point(...view.eye, eye);
      this.#homeRoom.point(...view.look, look);
    } else if (this.#inGreenhouse) {
      // In the greenhouse: the bench at the back, the beds before it (held upright, its own view).
      const { inside } = this.#data.greenhouse.camera;
      const [width, height] = this.#size;
      const upright = !screenShape(width, height, this.#data.scene.page).wide;
      const view = upright ? inside.upright : inside;
      this.#greenhouse.point(...view.eye, eye);
      this.#greenhouse.point(...view.look, look);
    } else if (this.#mode === 'wedding') {
      // At the arch: from behind her, a little above, the couple and the owl in front of it.
      this.#weddingShot(state, dtS, eye, look);
    } else if (this.#mode === 'intro' && state.wedding?.foal) {
      // A foal's reveal: close in on it, between its parents at the arch.
      const foal = this.#figure(state.wedding.foal);
      const { eye: e, look: l } = this.#data.wedding.reveal;
      this.#archView(e, l, foal?.model.root.position ?? null, eye, look);
    } else if (this.#mode === 'intro') {
      // A wild one's introduction: close in on its face over the fence, from the yard.
      const { eye: e, look: l } = camera.intro;
      const [ex, ez] = railPoint(e[0], e[2], this.#data);
      const [lx, lz] = railPoint(l[0], l[2], this.#data);
      eye.set(ex, e[1], ez);
      look.set(lx, l[1], lz);
    } else if (this.#mode === 'care' && state.befriending) {
      // At the fence: about her eyes, a step back from the rail, looking over it at the wild one.
      const { eye: e, look: l } = camera.fence;
      const [ex, ez] = railPoint(e[0], e[2], this.#data);
      const [lx, lz] = railPoint(l[0], l[2], this.#data);
      eye.set(ex, e[1], ez);
      look.set(lx, l[1], lz);
      this.#closeEye.copy(eye);
    } else if (this.#mode === 'care' && unicorn) {
      // About her eyes, a step back from her, on her side of it: looking at its face.
      const side = sideOf(unicorn, state.hero.at);
      const { eye: e, look: l } = camera.care;
      const [ex, ez] = inFrame(unicorn, e[0] * side, e[2]);
      const [lx, lz] = inFrame(unicorn, l[0] * side, l[2]);
      eye.set(ex, e[1], ez);
      look.set(lx, l[1], lz);
      this.#closeEye.copy(eye);
    } else {
      // Following her, a little ahead the way she's walking.
      const x = state.hero.at[0] + this.#lead.at[0];
      const z = state.hero.at[1] + this.#lead.at[1];
      // (Looking up at the rainbow, it eases back and down, and looks higher: the arch fills the
      // top of the screen, her still in it.)
      const { back, down, lookUp } = this.#data.weather.rainbow.lift;
      const lift = this.#lift;
      look.set(x, camera.follow.lookAt + lookUp * lift, z);
      eye.set(
        x,
        camera.follow.lookAt + camera.follow.height - down * lift,
        z + camera.follow.back + back * lift,
      );
    }
    const lens = this.#toLens;
    this.#aimLens(lens);
    if (!this.#placed) {
      this.#eye.copy(eye);
      this.#look.copy(look);
      Object.assign(this.#lens, lens);
      this.#placed = true;
      document.body.dataset['camera'] = this.#mode;
      if (this.#inside || this.#atHome || this.#inGreenhouse) {
        document.body.dataset['room'] = this.#mode;
      }
    } else if (this.#swoopS < this.#swoopLength) {
      this.#swoopS += dtS;
      const t = Math.min(1, this.#swoopS / this.#swoopLength);
      const eased = t * t * (3 - 2 * t);
      this.#eye.lerpVectors(this.#fromEye, eye, eased);
      this.#look.lerpVectors(this.#fromLook, look, eased);
      const from = this.#fromLens;
      this.#lens.fov = THREE.MathUtils.lerp(from.fov, lens.fov, eased);
      this.#lens.right = THREE.MathUtils.lerp(from.right, lens.right, eased);
      this.#lens.up = THREE.MathUtils.lerp(from.up, lens.up, eased);
      this.#useLens();
      if (t >= 1 && this.#mode === 'map') this.#markMap();
      if (t >= 1 && this.#mode === 'care') document.body.dataset['careReady'] = '';
      if (t >= 1 && this.#mode === 'water') document.body.dataset['waterReady'] = '';
      if (t >= 1 && this.#mode === 'hose') document.body.dataset['hoseReady'] = '';
      if (t >= 1 && this.#mode === 'hay') document.body.dataset['hayReady'] = '';
      if (t >= 1 && this.#mode === 'tree') document.body.dataset['treeReady'] = '';
      if (t >= 1 && this.#mode === 'plant') document.body.dataset['plantReady'] = '';
      if (t >= 1 && this.#mode === 'intro') document.body.dataset['introReady'] = '';
      if (t >= 1 && (this.#inside || this.#atHome || this.#inGreenhouse)) {
        document.body.dataset['room'] = this.#mode;
      }
    } else {
      const follow = 1 - Math.pow(1 - camera.follow.ease, dtS);
      this.#eye.lerp(eye, follow);
      this.#look.lerp(look, follow);
      Object.assign(this.#lens, lens);
      // Along the stall row the view goes with her finger, no lag (it eases its own way settling).
      if (this.#mode === 'stable') {
        this.#eye.x = eye.x;
        this.#look.x = look.x;
      }
    }
    this.#useLens();
    this.#camera.position.copy(this.#eye);
    this.#camera.lookAt(this.#look);
    // A test's own camera, pinned (frame sheets from the side, or the ranch camera on a unicorn):
    // never set in play.
    const on = this.#figure(this.#pinnedOn ?? undefined);
    if (on) {
      const at = on.model.root.position;
      const { follow } = this.#data.camera;
      this.#camera.position.set(at.x, follow.lookAt + follow.height, at.z + follow.back);
      this.#camera.lookAt(at.x, follow.lookAt, at.z);
    } else if (this.#pinnedView) {
      this.#camera.position.copy(this.#pinnedView.eye);
      this.#camera.lookAt(this.#pinnedView.look);
    }
  }

  /**
   * The wedding's camera (`wedding.camera`): wide as they arrive; close on the couple and the owl
   * from his opening through the garland and the nuzzle, her at the left edge; back out a little
   * from the hearts on, for their foal. From one shot to the next it moves in `moveS`, easing in
   * and out, from wherever it's got to.
   */
  #weddingShot(state: GameState, dtS: number, eye: THREE.Vector3, look: THREE.Vector3): void {
    const { camera } = this.#data.wedding;
    const phase = state.wedding?.phase;
    const shot: WeddingShot =
      phase === 'vows' || phase === 'garland' || phase === 'nuzzle'
        ? 'close'
        : phase === 'walk' || phase === undefined
          ? 'wide'
          : phase === 'snap'
            ? 'snap'
            : 'foal';
    const shots = { ...camera, snap: this.#data.wedding.snap.shot };
    const [width, height] = this.#size;
    const wide = screenShape(width, height, this.#data.scene.page).wide;
    const to = wide ? shots[shot] : shots[shot].upright;
    this.#archView(to.eye, to.look, null, eye, look);
    if (shot !== this.#shot) {
      // From where it's got to (a shot it never finished moving to, too).
      const from = wide ? shots[this.#shot] : shots[this.#shot].upright;
      const t = this.#shotT;
      const [wasEye, wasLook] = [new THREE.Vector3(), new THREE.Vector3()];
      this.#archView(from.eye, from.look, null, wasEye, wasLook);
      this.#shotEye.lerp(wasEye, t);
      this.#shotLook.lerp(wasLook, t);
      this.#shot = shot;
      this.#shotS = 0;
    }
    this.#shotS += dtS;
    const t = this.#shotT;
    if (t >= 1) return;
    eye.lerpVectors(this.#shotEye, eye, t);
    look.lerpVectors(this.#shotLook, look, t);
  }

  /** How far the wedding's camera is through its move to the shot it's on (0 to 1, eased). */
  get #shotT(): number {
    const t = Math.min(1, this.#shotS / this.#data.wedding.camera.moveS);
    return t * t * (3 - 2 * t);
  }

  /**
   * Test hook: the camera pinned in the arch's frame (m: x across it, y up, z out of its front), to
   * see the wedding from a side for a frame sheet; null lets it go. Never used in play.
   */
  pinArchCamera(
    eye: readonly [number, number, number] | null,
    look: readonly [number, number, number] = [0, 0, 0],
  ): void {
    if (!eye) {
      this.#pinnedView = null;
      return;
    }
    const at = { eye: new THREE.Vector3(), look: new THREE.Vector3() };
    this.#archView(eye, look, null, at.eye, at.look);
    this.#pinnedView = at;
  }

  /** Test hook: the skyline's clouds drift on `seconds`, and after that only when asked. */
  skyStep(seconds: number): void {
    this.#skyline.step(seconds);
  }

  /**
   * Test hook: the camera pinned at `eye`, looking at `look` (the world's m), to look at the sky
   * with nothing else in view; null lets it go. Never used in play.
   */
  pinCamera(
    eye: readonly [number, number, number] | null,
    look: readonly [number, number, number] = [0, 0, 0],
  ): void {
    this.#pinnedView = eye
      ? { eye: new THREE.Vector3(...eye), look: new THREE.Vector3(...look) }
      : null;
  }

  /** Test hook: the ranch camera on one of her unicorns (by who it is) rather than her; null, her. */
  pinCameraOn(look: string | null): void {
    this.#pinnedOn = look;
  }

  /**
   * Test hook: each foal out with the parent it's with, as drawn now: how close their meshes come
   * (m), where the foal stands in its parent's frame (m: `side` out from its middle, `ahead`
   * of it), and whether it's up against a building's wall (`byBuilding`, where it may trail).
   */
  foalGaps(): {
    look: string;
    parent: number;
    side: number;
    ahead: number;
    byBuilding: boolean;
  }[] {
    const state = this.#state;
    if (!state) return [];
    return state.foals.flatMap((record) => {
      const foal = this.#figure(record.look);
      const parent = this.#figure(record.follows);
      if (record.grown || !foal?.shown || !parent?.shown) return [];
      const at = foal.model.root.position;
      const from = parent.model.root.position;
      const heading = parent.model.root.rotation.y;
      const dx = at.x - from.x;
      const dz = at.z - from.z;
      return [
        {
          look: record.look,
          parent: nearest(meshPoints(foal.model.root), meshPoints(parent.model.root)),
          side: Math.abs(dx * Math.cos(heading) - dz * Math.sin(heading)),
          ahead: dx * Math.sin(heading) + dz * Math.cos(heading),
          byBuilding: byBuilding([at.x, at.z], this.#data),
        },
      ];
    });
  }

  /**
   * Test hook: how close the wedding's figures come, as drawn now (m, between their meshes' nearest
   * points): the couple, each of them and the owl, and each of them and their foal; and their
   * noses, apart and across (how far each nose is short of the other's, along the line between
   * them: below 0, their heads have passed each other, side by side); their `cheeks` (how far
   * clear of each other they are side by side, wherever they're level along that line and in
   * height: 0 touching, below 0 one passes through the other; see `sideBySide`); how far apart
   * they stand, and how far the first's nose reaches ahead of its middle. Null with no wedding.
   */
  weddingGaps(): Record<string, number> | null {
    const w = this.#state?.wedding;
    if (!w) return null;
    const [a, b] = w.picked.map((look) => this.#figure(look));
    if (!a?.shown || !b?.shown) return null;
    const pa = meshPoints(a.model.root);
    const pb = meshPoints(b.model.root);
    // (His feathers are 50,000 points: one in each 5 mm is near enough.)
    const owl = thin(meshPoints(this.#wedding.owl.root), 0.005);
    const gaps: Record<string, number> = {
      couple: nearest(pa, pb),
      owlA: nearest(pa, owl),
      owlB: nearest(pb, owl),
    };
    const na = a.model.nosePosition(new THREE.Vector3());
    const nb = b.model.nosePosition(new THREE.Vector3());
    gaps['noses'] = na.distanceTo(nb);
    const along = b.model.root.position.clone().sub(a.model.root.position).setY(0).normalize();
    gaps['noseGap'] = nb.clone().sub(na).dot(along);
    gaps['apart'] = a.model.root.position.distanceTo(b.model.root.position);
    gaps['reachA'] = na.clone().sub(a.model.root.position).setY(0).length();
    gaps['necks'] = a.model
      .neckPosition(new THREE.Vector3())
      .distanceTo(b.model.neckPosition(new THREE.Vector3()));
    gaps['cheeks'] = sideBySide(pa, pb, a.model.root.position, along);
    const foal = this.#figure(w.foal ?? undefined);
    if (foal?.shown) {
      const pf = meshPoints(foal.model.root);
      gaps['foalA'] = nearest(pa, pf);
      gaps['foalB'] = nearest(pb, pf);
    }
    return gaps;
  }

  /**
   * A camera in the arch's frame (m: x across it, y up, z out of its front), its middle moved to
   * `at` (a foal's reveal) if it's given.
   */
  #archView(
    e: readonly [number, number, number],
    l: readonly [number, number, number],
    at: THREE.Vector3 | null,
    eye: THREE.Vector3,
    look: THREE.Vector3,
  ): void {
    const { arch } = this.#data.ranch.spots;
    const [ox, oz] = at ? [at.x - arch.at[0], at.z - arch.at[1]] : [0, 0];
    const [ex, ez] = archPoint(e[0], e[2], this.#data);
    const [lx, lz] = archPoint(l[0], l[2], this.#data);
    eye.set(ex + ox, e[1], ez + oz);
    look.set(lx + ox, l[1], lz + oz);
  }

  /** Test hook: the wedding camera's shot, whether it's got there, and whether the garland's drawn. */
  weddingShot(): { shot: string; there: boolean; garland: boolean } {
    return { shot: this.#shot, there: this.#shotT >= 1, garland: this.#wedding.garlandShown };
  }

  /** Where the garland is on the screen (its middle, CSS px), for tests. */
  garlandOnScreen(): [number, number] {
    return this.#screenOfPoint(this.#wedding.garlandAt(new THREE.Vector3()));
  }

  /** Where the couple's necks are on the screen (between them), for tests. */
  coupleOnScreen(): [number, number] | null {
    const middle = this.#coupleMiddle();
    return middle ? this.#screenOfPoint(middle) : null;
  }

  /** The couple as drawn now (where each stands and its head is). */
  #couple(): Partner[] {
    const w = this.#state?.wedding;
    if (!w) return [];
    return w.picked.flatMap((look) => {
      const figure = this.#figure(look);
      if (!figure?.shown) return [];
      return [
        {
          forehead: figure.model.foreheadPosition(new THREE.Vector3()),
          neck: figure.model.neckPosition(new THREE.Vector3()),
          at: figure.model.root.position.clone(),
        },
      ];
    });
  }

  /** Between the couple's necks, where the garland goes. */
  #coupleMiddle(): THREE.Vector3 | null {
    const [a, b] = this.#couple();
    if (!a || !b) return null;
    return a.neck.clone().lerp(b.neck, 0.5);
  }

  /**
   * Test hook, once the map has swooped into place: the middle on the screen (CSS px) of each spot
   * in the area it shows, as <body>'s data-map-<spot>="x,y" (the grove's: its first tree's
   * crown, as the lane runs through its middle; the sign's, its board), and data-map-ready.
   */
  #markMap(): void {
    this.#camera.position.copy(this.#eye);
    this.#camera.lookAt(this.#look);
    this.#camera.updateMatrixWorld();
    const rect = this.canvas.getBoundingClientRect();
    const { spots } = this.#data.ranch;
    for (const spot of spotNames) {
      const key = `map${spot[0]?.toUpperCase() ?? ''}${spot.slice(1)}`;
      const [x, z] =
        spot === 'grove' ? (spots.grove.trees[0]?.at ?? spots.grove.at) : spots[spot].at;
      if (areaAt([x, z], this.#data) !== this.#mapArea) {
        document.body.removeAttribute(`data-map-${spot}`);
        continue;
      }
      const { sign } = spots;
      const y = spot === 'grove' ? 1.5 : spot === 'sign' ? sign.height + sign.size[1] / 2 : 0.5;
      const p = new THREE.Vector3(x, y, z).project(this.#camera);
      const sx = rect.left + ((p.x + 1) / 2) * rect.width;
      const sy = rect.top + ((1 - p.y) / 2) * rect.height;
      document.body.dataset[key] = `${sx.toFixed(0)},${sy.toFixed(0)}`;
    }
    document.body.dataset['mapReady'] = '';
  }

  get stats(): FrameStats {
    const { calls, triangles } = this.#renderer.info.render;
    return { calls, triangles, pixelRatio: this.#renderer.getPixelRatio() };
  }

  /**
   * Changes clothes to match the state, and the portrait's frame; draws her picture again if she's
   * changed. Test hook: <body>'s data-hair, data-shirt, data-horn, data-look and data-frame change
   * in the frame the new one is put on; data-likeness is what she has on in her picture (the
   * unicorn's bubble), "hair shirt", from the frame it's drawn.
   */
  #dress(state: GameState): void {
    const worn = document.body.dataset;
    this.#likeness.draw(this.#renderer, state.hero.hair, state.hero.shirt);
    if (state.frame !== this.#framed) {
      const frame = this.#data.frames[state.frame];
      for (const figure of this.#figures.values()) {
        if (!frame) continue;
        figure.portrait.background = this.#materials.colour(frame.window);
        figure.stage.background = this.#materials.colour(frame.window);
      }
      this.#framed = state.frame;
    }
    // At her mirror, she turns round once in each new thing she puts on.
    const changed = state.hero.hair !== this.#hero.hair || state.hero.shirt !== this.#hero.shirt;
    // (Never with her umbrella up: she puts it away first, and the twirl starts as it's gone.)
    if (changed && this.#mode === 'homeMirror') {
      if (this.#hero.holdingUmbrella) this.#twirlWaits = true;
      else this.#twirl();
    }
    if (state.hero.hair !== this.#hero.hair) this.#hero.wearHair(state.hero.hair);
    if (state.hero.shirt !== this.#hero.shirt) this.#hero.wearShirt(state.hero.shirt);
    for (const unicorn of state.unicorns) {
      const model = this.#figure(unicorn.look)?.model;
      if (model && unicorn.horn !== model.horn) model.wearHorn(unicorn.horn);
    }
    // Her first unicorn's, for the hooks.
    const first = this.#figure(state.unicorns[0]?.look)?.model;
    worn['hair'] = this.#hero.hair;
    worn['shirt'] = this.#hero.shirt;
    worn['horn'] = first?.horn ?? '';
    worn['look'] = first?.look ?? '';
    worn['frame'] = this.#framed;
    worn['likeness'] = this.#likeness.drawn;
  }
}

/** A point in the world as the rules take one. */
function point3(v: THREE.Vector3): Point3 {
  return [v.x, v.y, v.z];
}

/** Sets a test hook on <body> (an attribute), or takes it away (null), only when it changes. */
/**
 * Whether a wedding's under way at the arch (the couple set off, or there; not the picker, nor
 * while the owl explains about family), so the camera's on it.
 */
function ceremony(state: GameState): boolean {
  const phase = state.wedding?.phase;
  return phase !== undefined && phase !== 'pick' && phase !== 'family';
}

/** Part way (`t`, 0 to 1 and on) from one size to another, overshooting a little and settling. */
function popTo(from: number, to: number, t: number): number {
  if (t >= 1) return to;
  const eased = 1 - Math.pow(1 - t, 3) + Math.sin(t * Math.PI) * 0.25;
  return from + (to - from) * eased;
}

function tag(attribute: string, value: string | null): void {
  const body = document.body;
  if (value === null) body.removeAttribute(attribute);
  else if (body.getAttribute(attribute) !== value) body.setAttribute(attribute, value);
}

/** How a planted, watered seed looks growing now ("sprout", "sapling" or "tree"). */
function growthLook(plot: GameState['plots'][number], data: GameData): string | null {
  return plot.stage === 'planted' ? (growth(plot, data.planting)?.stage ?? null) : null;
}

/**
 * The grass, flat (in the xy plane: laid down, y is -z): a disc of `radius`, with a gap the size of
 * a plot (`size`, across and front to back) at each of the `plots`' middles (x, z on the ground).
 */
function groundShape(
  radius: number,
  plots: readonly Point[],
  size: readonly [number, number],
): THREE.ShapeGeometry {
  const shape = new THREE.Shape();
  shape.absarc(0, 0, radius, 0, Math.PI * 2, false);
  const [w, d] = size;
  for (const [x, z] of plots) {
    const gap = new THREE.Path();
    const y = -z;
    gap.moveTo(x - w / 2, y - d / 2);
    gap.lineTo(x - w / 2, y + d / 2);
    gap.lineTo(x + w / 2, y + d / 2);
    gap.lineTo(x + w / 2, y - d / 2);
    gap.closePath();
    shape.holes.push(gap);
  }
  return new THREE.ShapeGeometry(shape, 48);
}

/**
 * Every vertex of every mesh shown under `root`, in the world, as drawn now (skinned, posed): its
 * body, not the shadow on the grass under it (two shadows can nearly meet while the bodies are
 * well apart: a foal beside its parent read as 1.4 mm off it on CI, Dec 13).
 */
function meshPoints(root: THREE.Object3D): THREE.Vector3[] {
  root.updateMatrixWorld(true);
  const points: THREE.Vector3[] = [];
  root.traverseVisible((object) => {
    if (!(object instanceof THREE.Mesh) || object.userData['shadow'] === true) return;
    const mesh = object as THREE.Mesh;
    const count = mesh.geometry.getAttribute('position').count;
    for (let i = 0; i < count; i++) {
      points.push(mesh.getVertexPosition(i, new THREE.Vector3()).applyMatrix4(mesh.matrixWorld));
    }
  });
  return points;
}

/**
 * How far clear of each other two figures are side by side (m): wherever both have points level
 * with each other, along the line between them (`along`, from `from`, the first's middle) and in
 * height (in cells `cell` m square), the gap across between the first's nearest there and the
 * second's. Their least: 0 touching, below 0 one passes through the other, Infinity if they're
 * nowhere level (apart, nose to nose).
 */
function sideBySide(
  a: readonly THREE.Vector3[],
  b: readonly THREE.Vector3[],
  from: THREE.Vector3,
  along: THREE.Vector3,
  cell = 0.04,
): number {
  const across = new THREE.Vector3(-along.z, 0, along.x);
  const rel = new THREE.Vector3();
  const spans = (points: readonly THREE.Vector3[]): Map<string, [number, number]> => {
    const cells = new Map<string, [number, number]>();
    for (const p of points) {
      rel.copy(p).sub(from);
      const key = `${String(Math.round(rel.dot(along) / cell))},${String(Math.round(p.y / cell))}`;
      const d = rel.dot(across);
      const span = cells.get(key);
      if (!span) cells.set(key, [d, d]);
      else {
        span[0] = Math.min(span[0], d);
        span[1] = Math.max(span[1], d);
      }
    }
    return cells;
  };
  const [as, bs] = [spans(a), spans(b)];
  // Which side of the second the first is on, where they're level: by their middles there.
  let lean = 0;
  for (const [key, [a0, a1]] of as) {
    const other = bs.get(key);
    if (other) lean += a0 + a1 - other[0] - other[1];
  }
  let gap = Infinity;
  for (const [key, [a0, a1]] of as) {
    const other = bs.get(key);
    if (other) gap = Math.min(gap, lean >= 0 ? a0 - other[1] : other[0] - a1);
  }
  return gap;
}

/** One of the points in each `cell` m cube (the rest are within its width of it). */
function thin(points: readonly THREE.Vector3[], cell: number): THREE.Vector3[] {
  const seen = new Set<string>();
  return points.filter((p) => {
    const key = `${String(Math.round(p.x / cell))},${String(Math.round(p.y / cell))},${String(Math.round(p.z / cell))}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

/**
 * How close two sets of points come (m): an upper bound from a sample of each, then, sweeping the
 * second sorted across x, every pair that could still beat it (not every pair of thousands).
 */
function nearest(a: readonly THREE.Vector3[], b: readonly THREE.Vector3[]): number {
  if (a.length === 0 || b.length === 0) return Infinity;
  let best = Infinity;
  const every = (n: number): number => Math.max(1, Math.floor(n / 64));
  for (let i = 0; i < a.length; i += every(a.length)) {
    for (let j = 0; j < b.length; j += every(b.length)) {
      best = Math.min(best, (a[i] as THREE.Vector3).distanceToSquared(b[j] as THREE.Vector3));
    }
  }
  const sorted = [...b].sort((p, q) => p.x - q.x);
  for (const p of a) {
    let reach = Math.sqrt(best);
    // The first of the sorted within reach across x (a binary search), then on till past it.
    let lo = 0;
    let hi = sorted.length;
    while (lo < hi) {
      const mid = (lo + hi) >> 1;
      if ((sorted[mid] as THREE.Vector3).x < p.x - reach) lo = mid + 1;
      else hi = mid;
    }
    for (let i = lo; i < sorted.length; i++) {
      const q = sorted[i] as THREE.Vector3;
      if (q.x > p.x + reach) break;
      const d = p.distanceToSquared(q);
      if (d < best) {
        best = d;
        reach = Math.sqrt(best);
      }
    }
  }
  return Math.sqrt(best);
}
