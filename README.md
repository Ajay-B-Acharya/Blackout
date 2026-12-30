# BLACKOUT — The Last Signal · 3D

Open **BLACKOUT.html** in a WebGL 2 browser such as Chrome or Edge. The file includes the whole game and works offline. The original isometric game is in **BLACKOUT-Classic.html**.

![BLACKOUT v2.4 title screen](assets/title-screen.jpg)

![The agent and the Southbank coupe in the game engine](assets/agent-and-coupe.jpg)

![On foot in Southbank with a patrol machine ahead](assets/gameplay-3d.jpg)

## Rooftops and rescue

Pick up the orange crates on foot. Two crates on the starting street give you enough scrap for the hook. Tap the field kit on the left or press **K** to craft reusable equipment. Your next checkpoint saves it.

| Key | Action |
| --- | --- |
| M | Show your district, facing, nearest active shelter and objective distance. The white arrow marks you. The dashed line points straight to the target and can cross buildings. After Communication fails, open the map to check your position. Radar, machine and car tracking go offline. |
| E | Enter a marked building or leave it from inside. Each interior holds four scrap. |
| K | Open the field kit. Its buttons also work on touch screens. |
| H | Use the hook (two scrap) within 17 m of an intact building. Press again on the roof to rappel. |
| G | Deploy the glider (three scrap) from a rooftop. Turn with A/D or drag. Hold W to dive and S to slow your descent. |
| V | Hide from optical scanners for 15 seconds. The five-minute cooldown continues across checkpoint reloads. |

Camouflage leaves sprint trails and noise detectable. When a launcher lights up, aim at the machine and use your EMP before the missile leaves. Otherwise, clear the target area. Missiles can hit the street or bring down buildings. Escape through the southwest gate to see the evacuation report.

![Gliding between rooftops in Southbank](assets/glider.jpg)

![District map with player heading, objective and nearest shelter](assets/district-map.jpg)

## City time

Start at **16:00**. A full 24 hours takes eight minutes of play. Dusk, night and dawn change the light, shadows and street sounds. Street lamps switch on at dusk until Optics fails. From then on they stay dark and the view through your visor is dimmer. Pausing stops the clock and checkpoints remember the time.

## Sound

Settings has separate **Ambience** and **Effects** levels. The speaker button mutes the whole mix. Audio starts on interaction. Listen for the direction of heavy machine steps and missile launches. Buildings muffle outside sound. The original rain, night, boots, engine and debris clips were generated with OpenAI Sound and encoded as MP3 in assets/audio-bank.js for offline playback.

## Graphics and camera

Choose **Settings → Graphics** before starting or while paused. Every mode adjusts the 3D resolution as frame times change. Text, markers and touch controls stay at the browser's resolution.

| Mode | What to expect |
| --- | --- |
| Auto | Starts at Medium on desktop or Low with a coarse pointer. Drops detail if the frame rate stays low. |
| Low | Uses contact shadows, baked occlusion, fewer particles and shorter draw distances. Recommended on slower phones. |
| Medium | Adds filtered directional shadows, selective bloom and a longer view. |
| High | Adds volumetric haze and localized planar reflections on supported hardware. Uses the highest detail and shadow resolution. |

The intro, tower shutdowns and ending pause the simulation. Tap **Skip** or press **Enter**, **Space** or **Esc** to return immediately. Turn **Cinematics** off to skip all sequences. **Reduced motion** also skips them and disables weather particles.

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

Open index.html to use the source edition. The city and AI logic are in city.js, vehicles and movement in driving.js, 3D rendering in draw.js, and the interface and saves in app.js, the Web Audio mixer in audio.js. Districts and interiors are in districts.js, equipment in gear.js and missile attacks in siege.js. The renderer uses people.js for the agent, hunters and evacuees, vehicles.js for the coupes and wagons, models.js for city geometry, surfaces.js for materials and lighting, graphics.js for batching and quality, daylight.js for the city clock and sky lighting, effects.js for weather and post-processing, and cinema.js for camera sequences. The runtime in assets/engine.js is built from Three.js via engine.mjs.

With Chrome and Node.js installed, run `npm ci`, then `npm run build` to regenerate the standalone file. Run `npm test` for the source edition or `node campaign.test.cjs BLACKOUT.html` for the offline build. The automated campaign advances the simulation with a fixed random seed.

Run these additional checks in Chrome with the network disabled by the test scripts.

```sh
node environment.test.cjs BLACKOUT.html
node features.test.cjs
node cinema.test.cjs BLACKOUT.html
node graphics.test.cjs street Auto BLACKOUT.html 140
node graphics.test.cjs reflections High BLACKOUT.html 100
node graphics.test.cjs touch Auto BLACKOUT.html 100 phone
```

The graphics checks sample a daylight street and night driving. They log the GPU, frame rate, 95th percentile frame time, draw calls and actual render size, then save screenshots in `.test/`. Phone emulation checks the interface and controls using the computer's GPU. Test on target phones to measure device performance.

For static hosting, copy **BLACKOUT.html** to the site's root as **index.html**. It contains the game, renderer, fonts and licenses. Keep the same published address when upgrading so existing players can access browser saves.

The meshes, fabric and paint maps, overcast environment and occlusion maps are generated locally. The facial texture in assets/agent.jpg is an original AI-generated portrait of a fictional adult. The build embeds it as assets/agent-texture.js for local WebGL access and includes it in the standalone game. The v2.4 title artwork in assets/sundown.webp is an original AI-generated illustration. The opening screen shows the checkpoint district, local time and remaining tower links. The fonts are Anton, Barlow Condensed and IBM Plex Mono. Font and Three.js licenses are included in assets and in the standalone HTML.
