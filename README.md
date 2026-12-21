# Blow On It

A top-down Christmas game for Parker: 12 rooms, 4 power-ups, one blinking screen.

```
npm install
npm run dev     # play locally
npm test        # a script plays the whole game and checks every lock
npm run build
```

## Before giving it

1. Write your own words over `WRITE_THIS_YOURSELF` in `src/copy.ts`, and adjust the lines marked `IN-JOKE`.
2. Seal the real gift code. Never commit it in plain text:
   `UNLOCK_CODE=<12+ letters or digits> GIFT_CODE=<gift-card-code> node scripts/seal.mjs`
3. Push to GitHub with Pages set to "GitHub Actions". The deploy refuses to run while the demo code or the placeholder note is still there.
4. Point the card's QR code at `https://<site>/#code=<unlock-code>`.

The committed demo unlock code is `DEMO-DEMO-DEMO`.

## Where things live

- `src/rooms.ts`: room layouts as text grids
- `src/game.ts`: rules, with no DOM
- `src/copy.ts`: every joke and hint
- `src/main.ts`: screen and controls
- `src/render.ts`, `src/sprites.ts`: rooms, hero and items
- `src/fx.ts`, `src/audio.ts`: particles, shake and sound
