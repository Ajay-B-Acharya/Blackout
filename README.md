# BLACKOUT — The Last Signal

Open **BLACKOUT.html** in Chrome or Edge. This standalone edition runs offline. Progress stays in the current browser profile and may be tied to the file's location. Use the same file for each session.

Walk over a gold chip and a blue battery, then use the orange tower. Hold two directions together to follow the diagonal streets. A good first route is down-right to the chip, then up-right to the battery.

| Control | Action |
| --- | --- |
| WASD or arrows | Move |
| Shift | Sprint and leave a trail |
| E | Use a shelter, tower, stash or gate |
| Q | Drop a decoy |
| Esc | Pause or back |
| Left / right, then up / down | Choose a dial and change its frequency |

The Field Manual covers the route and tower tradeoffs. Shelter actions and shutdowns save checkpoints. After the last tower, reach the southwest gate within 45 seconds and press E. A timeout lets you retry from the last tower.

## Working on the game

Open index.html for the editable version. The simulation lives in city.js, the canvas renderer in draw.js, and the menu, audio, controls, and saves in app.js. Use Node.js to run `npm run build` after edits to recreate BLACKOUT.html.

With Chrome and Node.js installed, run `npm ci` then `npm test` for a seeded campaign test in Playwright. To test the bundle, use `node campaign.test.cjs BLACKOUT.html`.

The original title image and its generation prompt are in assets. The fonts are Anton, Barlow Condensed and IBM Plex Mono. Their licenses are included in assets and in the standalone HTML.
