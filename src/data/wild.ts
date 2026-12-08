import type { GameDataInput } from './schema';

// Wild unicorns at the fence (Brandon, Dec 7 and 8): Midnight comes the first time she picks
// apples and waits in the field, by its rail; three of her favourite apples, fed by hand over the
// rail (over as many visits as it takes), befriend her. Each brings her a step closer; on the third
// she hops the fence and joins. Distances, the hop and where she lands are first guesses for
// Brandon's feel test.
export const wild = {
  look: 'midnight',
  // "2 is the max on screen at once" (Brandon, Dec 8): no wild one comes while two are out.
  most: 2,
  befriend: 3,
  fence: {
    // Left of the yard's middle as she faces the field (m along the fence from its middle).
    along: -2.4,
    // Her middle this far back from the rail with none, one and two eaten: about 0.35 m a step,
    // her nose 0.75 m behind the rail at first and just at it by the third.
    back: [1.85, 1.5, 1.15],
    // Lara stands this far out from the rail, toward the yard, and this far along it from her.
    stand: { out: 0.55, along: 0.25 },
  },
  // After the last apple she eats it (and wiggles) for a moment with Lara up close; then Lara's
  // back on the ranch to watch (the camera swooping out), and a second later she hops: over the
  // rail in a second and a bit, about a metre up at the top, landing in the yard beside Lara (rail
  // frame: along it, out from it toward the yard).
  hop: { waitS: 2.4, watchS: 1.0, seconds: 1.3, height: 1.0, land: [-1.3, 1.4] },
  // Her introduction, the first time she comes (Brandon's Dec 8 playtest): the camera swoops in
  // on her at the fence, a frame round her with her name, her sparkles every half second and a
  // soft glow, for four seconds; then it eases back. The frame is this big (CSS px), at the
  // middle of the screen, where the camera puts her face, fading in once it's there.
  intro: { seconds: 4, sparkleEveryS: 0.5, ringPx: 210, fadeS: 0.4 },
  // Joining, she isn't thirsty, hungry or lonely yet (they build from here, as the first one's do).
  start: { thirst: 0.2, hunger: 0.15, loneliness: 0 },
} satisfies GameDataInput['wild'];
