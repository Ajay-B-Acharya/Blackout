# BLACKOUT — The Last Signal · 3D

Open **BLACKOUT.html** in a WebGL 2 browser such as Chrome or Edge. The file includes the whole game and works offline. The original isometric game is in **BLACKOUT-Classic.html**.

## Start on Southbank

The orange car is on your right. Press **F** to drive, or follow the gold marker on foot. Collect one access chip and one battery per tower. Exit your car and press **E** at a tower to align the signal dials. Every shutdown weakens the machines and takes away a survival system. After the fifth shutdown, get to the southwest gate in 75 seconds and press **E** on foot.

| On foot | Action |
| --- | --- |
| WASD | Move relative to the camera |
| Mouse drag or left and right arrows | Turn |
| L | Toggle free mouse look where supported |
| Scroll wheel | Adjust camera distance |
| Shift / C / Space | Sprint / toggle crouch / jump |
| X or click | Fire the EMP when the reticle appears. Costs 38 energy and stuns a machine for four seconds. |
| Q | Deploy a decoy |
| E | Use a shelter, tower, stash or gate |
| F | Enter a nearby car |
| Esc or P | Pause. Esc also releases mouse look. |
| Left and right, then up and down | Select and tune a dial |

## Driving

Use W and S to accelerate or reverse, A and D to steer, Space or Shift to brake, and F to exit at low speed. A car can collect supplies, attracts nearby machines and takes damage in crashes. While driving, the orange meter shows the condition of the car. On foot, it shows your stamina.

Touch controls include a stick, drag to look, tap to fire, Run, Q, E and F. Run brakes in a car. A keyboard is needed for crouching and jumping.

Shelter actions and tower shutdowns save checkpoints in your current browser. Keep using the same file and browser profile. Continuing restores your inventory and objective, and resets patrols and parked cars.

## Source and tests

Open index.html to use the source edition. The city and AI logic are in city.js, vehicles and movement in driving.js, 3D rendering in draw.js, and the interface, saves and audio in app.js. The runtime in assets/engine.js is built from Three.js via engine.mjs.

With Chrome and Node.js installed, run `npm ci`, then `npm run build` to regenerate the standalone file. Run `npm test` for the source edition or `node campaign.test.cjs BLACKOUT.html` for the offline build. The automated campaign advances the simulation with a fixed random seed.

The original title image and its generation prompt are in assets. The fonts are Anton, Barlow Condensed and IBM Plex Mono. Font and Three.js licenses are included in assets and in the standalone HTML.
