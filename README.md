# Blow On It

A top-down Christmas game for Parker: 12 rooms, 4 power-ups, one blinking screen.

```
npm install
npm run dev     # play locally
npm test        # a script plays the whole game and checks every lock
npm run build
```

## The finale

Parker has to blow into the phone to boot the cartridge; holding A works as a fallback. Open `https://ak1knight.github.io/parkers-christmas-game/?mictest` to try the microphone on a real phone, and adjust the numbers in `src/meter.ts` if it is too easy or too hard.

## The music

An original tune in `src/tune.ts`, written as note names, one bar per line. Each power-up adds a part and fixes more wrong notes; blowing the cartridge clean plays it properly. The button under the screen cycles sound on, music off and all off.

## Before giving it

1. Write your note in `note.txt` and adjust the lines marked `IN-JOKE` in `src/copy.ts`. Git ignores `note.txt`, so keep your own copy.
2. Run `node scripts/seal.mjs`. It seals the note with the real gift code, which it asks for without showing, and prints a random unlock code and the QR link. Make the QR image with an offline tool, since the link opens the gift.
3. Delete the demo override, then commit `src/sealed.ts` and push: `gh variable delete ALLOW_DEMO_SEAL`. From then on the deploy refuses to run while the demo code is still there.

The repo is public: the note and gift code are only readable with the unlock code, but everything in `src/copy.ts` is readable by anyone. To change the note after printing the card, reseal with the same code: `UNLOCK_CODE=... node scripts/seal.mjs`.

The committed demo unlock code is `DEMO-DEMO-DEMO`.

## Where things live

- `src/rooms.ts`: room layouts as text grids
- `src/game.ts`: rules, with no DOM
- `src/copy.ts`: every joke and hint
- `src/main.ts`: screen and controls
- `src/render.ts`, `src/sprites.ts`: rooms, hero and items
- `src/fx.ts`, `src/audio.ts`: particles, shake and sound
