import type { GameDataInput } from './schema';

// The hero: the child the game is made for. Everything that says her name reads it from here, so
// changing this one line renames her everywhere (a customer's kid, or a made-up hero for the public
// demo before launch).
export const hero = {
  name: 'Lara',
} satisfies GameDataInput['hero'];
