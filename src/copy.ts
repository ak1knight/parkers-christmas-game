// All of the jokes live here so the voice is easy to tune.
// Lines marked IN-JOKE are good places for family material.

import type { Item } from './rooms';

export const ITEMS: Record<Item | 'lint', { name: string; blurb: string }> = {
  puff: { name: 'THE PUFF', blurb: 'Blow on it. The manual says never, ever to do this. Press A facing dust.' },
  jiggle: { name: 'THE JIGGLE', blurb: 'Precision engineering by violence. Press A facing a crooked bridge.' },
  cart: { name: 'THE SECOND CARTRIDGE', blurb: '“Pro Lawn Bowling ’93”. Nobody asked for it. It is very heavy. Press A on a floor switch.' },
  reset: { name: 'HOLD RESET', blurb: 'The sacred save ritual. Face a block that is on a plate and press A: the room reboots, the block stays.' },
  lint: { name: 'LINT', blurb: 'It does nothing. It has never done anything. You feel incredible.' },
};

export const LOCKED = {
  dust: 'It’s dusty. You have lungs, but no technique.',
  bridge: 'The bridge is in crooked. You politely decline to hit it.',
  slot: 'A floor switch. It wants something heavy and unloved to sit on it.',
  block: 'A save block. You do not know how to keep anything yet.',
};

export const SAY = {
  puffed: 'PFFFT. Twelve years of dust, gone. The manual weeps.',
  jiggled: 'WHACK. Perfectly seated. Science has no comment.',
  placed: 'Pro Lawn Bowling ’93 has finally contributed something.',
  held: 'You held RESET and powered off like your life depended on it. That block is saved.',
  nothingToSave: 'Nothing worth saving here. Put it on a plate first.',
  released: 'You let go of the save. It was a good save.',
  nothing: 'You press A meaningfully. Nothing happens.',
  blank: 'The sign is blank. Budget cuts.',
  secret: 'SECRET FOUND. Your classmates will never believe you.',
  secretAgain: 'ANOTHER SECRET. You have become insufferable.',
  floorsHold: 'The floor has given up arguing. It will hold now.',
  zapped: 'Static got you. Back to the door. Have you tried blowing on yourself?',
};

export const SIGNS: Record<string, string> = {
  start: 'INSERT HERO. This cartridge has a fault. Please do not blow on it. (Blow on it.)',
  switch: 'Standing on the switch opens the door below. Walking to the door closes it. Think about that.',
  manualHint: 'MANUAL, p.3, in a previous owner’s pencil: “the lint den is south. get the PUFF.”',
  manualLie: 'MANUAL, p.9, same pencil: “there is a warp whistle behind the fridge.” There is no fridge.', // IN-JOKE
  attic: 'This attic was last cleaned in a previous console generation.',
  page47: 'PAGE 47. The strategy guide said “see page 47”. You did. There is nothing else on it.',
  bin: 'BARGAIN BIN: everything $1. Two save blocks, two plates, two floors that will not survive you. You will need to keep something through a RESET. Come back when you know how.',
  closet: 'Ancient wisdom: HOLD RESET while turning it OFF, or lose everything. Nobody has ever checked.',
  password: 'PASSWORD: SOCK-HAM-7. It does not do anything. Write it down anyway.', // IN-JOKE
  oldman: 'It’s dangerous to go alone! I’d come, but I have a thing.',
  vault: 'SAVE CELLAR: both blocks on both plates and the north door opens. RESET is free. Dignity is not.',
  jiggleRoom: 'The Jiggle is behind these blocks. Think, then push. Or push, then RESET.',
  boss: 'THE BLINKING SCREEN. Everything you have learned, in order, from the bottom up.',
  score: 'HIGH SCORE — COLIN — 9,999,999. Set while you were not looking. Unbeatable.', // IN-JOKE
};

export const HINTS = {
  puff: 'Go west, then south. Something in the Lint Den is breathing.',
  attic: 'You can Puff now. The door north of the Title Screen is dusty. Puff the attic too.',
  atticClear: 'The attic is clear. Try the room west of it, and bring your shoving arm.',
  bridge: 'You can Jiggle now. There is a crooked bridge east of the Title Screen.',
  cartridgeGet: 'Cross the Title Screen bridge, then head south from the Bargain Bin.',
  cartridge: 'Put your dreadful bowling game on the Title Screen switch.',
  reset: 'Go south through the door you just opened.',
  bin: 'Bargain Bin: cross one cracked floor, push the block on its plate, HOLD RESET on it. Then do the other.',
  boss: 'East of the Bargain Bin, then north. Bring everything.',
  bossRoom: 'Bottom to top: Puff, Jiggle, Cartridge, then push the block on its plate and HOLD RESET.',
  pushing: 'Push the blocks out of the way. You can only push, never pull. RESET starts the room over.',
  vault: 'Get both blocks onto both plates to open the north door. RESET if you wedge one.',
};

export const TITLE = {
  name: 'BLOW ON IT',
  tag: 'A Christmas cartridge for Parker. Condition: “used, good”.',
  start: 'Press Start',
  resume: 'Continue (you held RESET, well done)',
  restart: 'Erase save file',
};

export const BLOW = {
  heading: 'CONTACTS: DUSTY',
  start: 'The cartridge will not boot. The manual says never to blow on it.',
  button: 'Blow on it (uses the microphone)',
  asking: 'Say yes to the microphone. The manual cannot stop you now.',
  listening: 'BLOW. Into the phone. Yes, really.',
  sigh: 'That was a sigh. Put your back into it.',
  stages: ['Dust is moving. The colours are very wrong.', 'The colours are coming back. Nearly there. Keep going!'],
  holding: 'Holding A. Coward.',
  hold: 'Hold A instead (coward)',
  noMic: 'No microphone. Fine. Hold A like a person with no lungs.',
  done: 'IT BOOTS.',
  privacy: 'Nothing is recorded or sent anywhere.',
  tested: 'Microphone works. Nothing unlocked, nice try.',
};

export const BOOT = ['CHECKING CARTRIDGE…', 'DUST: REMOVED', 'CONTACTS: VIOLENTLY ALIGNED', 'LAWN BOWLING: STILL BAD', 'SAVE FILE: HELD', 'IT WORKS. IT ACTUALLY WORKS.'];

export const GRADE = {
  rental: 'RENTAL. You finished it. Return by Monday.',
  owned: 'OWNED. Every secret found. This one is yours forever.',
};

// Replace WRITE_THIS_YOURSELF with your own words. The deploy refuses to run until you do.
export const SINCERE_NOTE = [
  'Okay, jokes off for ten seconds.',
  'WRITE_THIS_YOURSELF',
  'Merry Christmas, Parker.',
  '— Alex',
];

// TODO(Alex): say how this particular gift is redeemed.
export const REDEEM_NOTE = 'That is your present. If the code gives you any trouble, text Alex. Do not blow on it.';
