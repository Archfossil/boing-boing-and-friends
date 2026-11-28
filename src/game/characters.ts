// Single source of truth for the cast. Colors here are used by the
// placeholder art in textures.ts — keep them in sync with docs/CHARACTERS.md.

export const COLORS = {
  boingPink: 0xff8fc8,
  boingMuzzle: 0xfff4fa,
  kittyBlue: 0xa8d8ff,
  kittyBelly: 0xeaf6ff,
  dumplingCyan: 0x3fd6e0,
  dumplingWhite: 0xffffff,
  sushiOrange: 0xff9a3c,
  sushiCream: 0xfff1d0,
  snakeGreen: 0x4caf50,
  snakeBelly: 0xc5e1a5,
  spiderBlack: 0x222222,
  shrimp: 0xff8a65,
  maniBrown: 0x9c6644,
  maniMuzzle: 0xd9a679,
  maniAntler: 0xf2d7a7,
  floydTeal: 0x4db6ac,
  floydWing: 0x80cbc4,
  floydBelly: 0xffe0b2,
  floydCrest: 0xffa726,
  floydBeak: 0xffcc80,
  penguinDark: 0x37474f,
  penguinBeak: 0xffa726,
  tacoScarf: 0xe53935,
  pesoKerchief: 0x1e88e5,
  ink: 0x2b1d3a,
} as const;

export interface Character {
  key: string;
  name: string;
  description: string;
  role: 'hero' | 'sidekick' | 'villain';
}

export const CAST: Character[] = [
  { key: 'boing', name: 'Boing-Boing', role: 'hero', description: 'A little pink round fox who bounces everywhere.' },
  { key: 'kitty', name: 'Kitty Cat', role: 'sidekick', description: "A light-blue cat, Boing-Boing's best friend. Follows along, gives tips, shoos away baddies." },
  { key: 'dumpling', name: 'Dumpling', role: 'hero', description: 'A dolphin — cyan on top, white on the bottom — who swims through rings.' },
  { key: 'sushi', name: 'Sushi-cat', role: 'hero', description: 'An orange, tube-shaped cat with a cream belly who makes sushi rolls. Loves shrimp!' },
  { key: 'mani', name: 'Mani the Music Moose', role: 'hero', description: 'A cuddly brown moose with soft antlers who loves to play the keyboard.' },
  { key: 'floyd', name: 'Floyd', role: 'hero', description: 'A friendly teal pterodactyl who makes cave paintings.' },
  { key: 'taco', name: 'Taco', role: 'hero', description: 'A dancing penguin in a red scarf. Strikes a pose for you to copy.' },
  { key: 'peso', name: 'Peso', role: 'hero', description: "Her own penguin, in a blue neckerchief. Copies Taco's dance moves." },
  { key: 'snake', name: 'Snake', role: 'villain', description: 'Green and wiggly. Goes "hisssss".' },
  { key: 'spider', name: 'Spider', role: 'villain', description: 'Black and leggy. Skitters around.' },
];

/** Friendly lines Kitty Cat says. Short words — the player is 5 and may not read yet. */
export const KITTY_LINES = {
  snakeAhead: ['Snake! Jump!', 'Hop over the snake!', 'Hiss-y snake ahead!'],
  spiderAhead: ['Spider! Watch out!', 'Jump past the spider!'],
  shoo: ['Shoo, shoo!', "I'll help!", 'Go away, baddie!'],
  cheer: ['Yay, Boing-Boing!', 'So bouncy!', 'You did it!', 'Wheee!'],
  oops: ['Oopsie! Try again!', "It's okay!", 'Boing back up!'],
  mushroom: ['Big boing!', 'Up, up, up!', 'So high!', 'Wheee!'],
  milestone: ['Hooray!', 'Best friends!', 'Happy dance!', 'Hearts, hearts!'],
  start: ["Let's go!", 'This way!'],
  thisWay: ['This way!', 'Over here!', "Let's go!"],
  jumpGap: ['Jump!', 'Big jump!'],
  boost: ['Zoom!', 'So fast!', 'Zoom zoom!'],
  loop: ['Loop-de-loop!', 'Wheee!', 'Round and round!'],
  bop: ['Bop!', 'Boing!', 'Got it!', 'Bye-bye!'],
  goal: ['You did it!', 'Hooray, Boing-Boing!', 'We made it!'],
};

export function pick<T>(arr: readonly T[]): T {
  return arr[Math.floor(Math.random() * arr.length)];
}

/** Things Mani the Music Moose says. Short words — the player is 5 and may not read yet. */
export const MANI_LINES = {
  start: ["Let's play!", 'Music time!', 'Ready? Play!'],
  pick: ['Pick a song!', 'Which song?', 'Choose a song!'],
  hint: ['This one!', 'The shiny key!', 'Tap the glowing key!'],
  groovy: ['Groovy!', 'Toot toot!', 'So good!', 'Dance time!'],
  done: ['Bravo!', 'What a song!', 'Encore!', 'Beautiful!'],
  listen: ['Listen to your song!', 'You played this!'],
};

/** Things Sushi-cat says while cooking. Short words — the player is 5 and may not read yet. */
export const SUSHI_LINES = {
  cook: ["Let's cook!", 'Cooking time!'],
  stir: ['Stir the rice!', 'Round and round!'],
  chop: ['Chop chop!', 'Slice it up!'],
  spread: ['Spread the rice!', 'Smoosh smoosh!'],
  roll: ['Roll it up!', 'Roll roll roll!'],
  slice: ['Cut the roll!', 'Chop chop!'],
  shape: ['Shape the rice!', 'Pat pat pat!'],
  top: ['Fish on top!', 'Put it on!'],
  great: ['Purr-fect!', 'Yummy!', 'Great job!', 'Ooh, nice!'],
  follow: ['Follow the star!', 'Trace the dots!'],
  rollDough: ['Roll the dough!', 'Roll roll roll!'],
  sauce: ['Swirl the sauce!', 'Round and round!'],
  cheese: ['Sprinkle cheese!', 'Cheesy!'],
  bake: ['Into the oven!', 'Bake it!'],
  cutPizza: ['Cut the pizza!', 'Slice slice!'],
  fry: ['Shake the fries!', 'Sizzle sizzle!'],
  nuggets: ['Make nuggets!', 'Squish squish!'],
  ketchup: ['Squiggle ketchup!', 'Yummy ketchup!'],
  boil: ['Boil the pasta!', 'Bubble bubble!'],
  grate: ['Grate the cheese!', 'Scritch scratch!'],
  pour: ['Pour the milk!', 'Glug glug!'],
  stirMac: ['Stir it up!', 'Cheesy cheesy!'],
};

/** Things Floyd the pterodactyl says (shown in a speech bubble — there are no voices). */
export const FLOYD_LINES = {
  type: ['What did you paint?', 'Spell it!', 'Find the letters!'],
  typed: ['You wrote it!', 'Great spelling!', 'Yes!', 'Super!'],
  pick: ['Pick one to paint!'],
  paint: ['Paint it your way!', "Let's paint!"],
  numbers: ['Find the numbers!', 'Match the numbers!'],
  done: ['Beautiful!', 'A masterpiece!', 'Cave-tastic!'],
  fly: ['Whoosh!', 'Wheee!'],
};

/** Things friends say in the playroom (speech bubbles only — she doesn't need to read them). */
export const PLAY_LINES = {
  wheee: ['Wheee!', 'Whoa!', 'Up up up!'],
  boing: ['Boing!', 'Hop!', 'Over you!'],
  hi: ['Hi!', 'Hello!', 'Play with me!'],
  bump: ['Oopsie!', 'Hee hee!', 'Bump!'],
  snack: ['Snack time!', 'For you!', 'Yum yum!'],
  yum: ['Yum!', 'Nom nom!', 'Thank you!'],
  piano: ['La la la!', 'Music!'],
  dance: ['Dance time!', "Let's dance!"],
  fly: ['Hold on!', 'Up we go!'],
  splash: ['Splash!', 'Sploosh!'],
};

/** Things Taco the dancing penguin says (speech bubble only). */
export const TACO_LINES = {
  watch: ['Watch me!', 'Look at me!', 'My turn!'],
  yourTurn: ['Your turn!', 'Copy me!', 'Now Peso!'],
  right: ['Yes!', 'Groovy!', 'You got it!'],
  wrong: ['Oops-a-daisy!', 'Like this!', 'Try again!'],
  party: ['Dance party!', 'Woohoo!', 'Penguin power!'],
};
