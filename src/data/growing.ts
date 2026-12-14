// One grow time for everything that grows (Brandon, Dec 13: "Prolly good to have 1 minute grow
// times everywhere for simplicity"): a minute of play from a watering to ripe, for the red tree's
// apples (`orchard.growS`), a planted seed to a grown tree (`planting.growS`), and every crop in the
// greenhouse (`crops.*.growS`), a strawberry bush back at its leaves included. Each of those reads
// this one number; change it here. (Time passes only while she plays.)
export const growS = 60;
