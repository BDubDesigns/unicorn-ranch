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
  // on her at the fence, then her card, like a fighting game's new character (Brandon, Dec 8: "some
  // backgrounds with a cool little gradient or design slides from the side or top, maybe 2 or 3 of
  // them stack on each other and frames just the unicorn"): three slanted bands slap in behind her
  // a beat apart, light ones so a dark unicorn stands out, a soft light behind her, her name and a
  // line, and her sparkles every half second; then the bands slide out and the camera eases back.
  // Eight seconds in all, the card up for about six and a half (Brandon, Dec 8, was 4: "it could
  // last longer cuz it looks great 👍 maybe double it").
  intro: {
    seconds: 8,
    sparkleEveryS: 0.5,
    fadeS: 0.3,
    card: {
      slideS: 0.35,
      outS: 0.3,
      centre: 0.3,
      line: 'came to visit!',
      ink: 'cardInk',
      gold: 'cardGold',
      bands: [
        // The wide one behind her: violet to pink.
        {
          colours: ['cardViolet', 'cardPink'],
          height: 0.3,
          at: 0,
          slantDeg: -8,
          from: 'left',
          delayS: 0,
        },
        // A thin ink stripe along its top edge.
        {
          colours: ['cardInk', 'cardInk'],
          height: 0.022,
          at: 0.165,
          slantDeg: -8,
          from: 'right',
          delayS: 0.08,
        },
        // A sky-blue strip under it, its dots growing toward one end.
        {
          colours: ['cardSky', 'cardSkyDeep'],
          height: 0.085,
          at: -0.19,
          slantDeg: -8,
          from: 'right',
          delayS: 0.16,
          dots: { colour: 'silverLight', px: 9, size: 0.9 },
        },
      ],
      glow: { colour: 'silverLight', strength: 0.85, size: 0.75, at: 0.02 },
    },
  },
  // Joining, she isn't thirsty, hungry, lonely or tangled yet (they build from here, as the first
  // one's do): she wants brushing about nine minutes after she joins.
  start: { thirst: 0.2, hunger: 0.15, loneliness: 0, tangles: 0.15 },
} satisfies GameDataInput['wild'];
