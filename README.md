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

1. Write your own words over `WRITE_THIS_YOURSELF` in `src/copy.ts`, and adjust the lines marked `IN-JOKE`.
2. Seal the real gift code: `node scripts/seal.mjs`. It asks for the code without showing it and prints a random unlock code and the QR link. Make the QR image with an offline tool, since the link opens the gift.
3. Delete the demo override, then push: `gh variable delete ALLOW_DEMO_SEAL`. From then on the deploy refuses to run while the demo code or the placeholder note is still there.

The repo is public, so your note in `src/copy.ts` can be read by anyone who looks.

The committed demo unlock code is `DEMO-DEMO-DEMO`.

## Where things live

- `src/rooms.ts`: room layouts as text grids
- `src/game.ts`: rules, with no DOM
- `src/copy.ts`: every joke and hint
- `src/main.ts`: screen and controls
- `src/render.ts`, `src/sprites.ts`: rooms, hero and items
- `src/fx.ts`, `src/audio.ts`: particles, shake and sound
