const { chromium } = require('playwright');
const assert = require('node:assert/strict');
(async () => {
  const browser = await chromium.launch({channel:'chrome'});
  try {
    const page = await browser.newPage({offline:true, viewport:{width:1366,height:768}});
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    await page.goto(require('node:url').pathToFileURL(require('node:path').resolve(process.argv[2] || 'BLACKOUT.html')).href);
    const click = a => page.click('[data-action="'+a+'"]');
    assert.ok(await page.evaluate(() => $('station').textContent.includes('16:00') &&
      $('links').children.length === 5 && $('menu').firstElementChild.dataset.action === 'new'));
    await click('options');
    await click('prefmovies');
    await page.waitForFunction(() => mix && Object.keys(mix.samples).length === 5 && ac.state === 'running');
    await page.locator('[data-volume=ambience]').press('Home');
    await page.waitForFunction(() => mix.ambience.gain.value < 0.001);
    await page.locator('[data-volume=ambience]').press('End');
    await click('close');
    await click('new');
    await page.waitForFunction(() => state === 'play' && renderer);
    await page.evaluate(() => {
      sound('boot');
      for (const effect of ['step','launch','blast']) sound(effect, robots[0]);
    });
    await page.keyboard.press('f');
    await page.waitForFunction(() => mix.loops.engine.level.gain.value > 0.36);
    await click('sound');
    await page.waitForFunction(() => mix.master.gain.value < 0.001);
    await click('sound');
    await page.waitForFunction(() => mix.master.gain.value > 0.99);
    await page.keyboard.press('Escape');
    await page.waitForFunction(() => mix.loops.engine.level.gain.value < 0.001);
    await page.evaluate(() => {
      const phases = [0, 40, 160, 280, 400, 480].map(t => cityClock(t, 0).phase);
      if (phases.join() !== 'Day,Dusk,Night,Dawn,Day,Day') throw Error(phases);
      if (cityClock(0, 2).darkness <= cityClock(0, 0).darkness) throw Error('Optics');
      game.time = 160;
      save();
      launch(read(slot));
    });
    await page.waitForFunction(() => $('locate').textContent.includes('Night') && mix.loops.night.level.gain.value > 0.4);
    assert.ok(await page.evaluate(() => powerLights.some(l => l.visible) && sun.intensity < 0.3));
    await page.evaluate(() => { game.stage = 2; });
    await page.waitForFunction(() => powerLights.every(l => !l.visible));
    console.log('Day, dusk, night, dawn, checkpoint clock and power passed');
    await page.click('#locate');
    assert.ok(await page.evaluate(() => state === 'atlas' && $('panel').textContent.includes('Southbank') &&
      $('panel').textContent.includes('No radar') && $('radar').hidden));
    await page.keyboard.press('m');
    await page.evaluate(() => {
      game.stage = 0;
      Object.assign(player, centers[1]);
      heading = Math.PI / 2;
      updateNavigation();
    });
    await page.keyboard.press('m');
    assert.ok(await page.evaluate(() => $('panel').textContent.includes('Glassworks') &&
      $('panel').textContent.includes('Facing E') && $('panel').textContent.includes('Machine')));
    console.log('Online and offline map positions passed');
    await page.evaluate(() => {
      game.stage = 3;
      game.time = 160;
      game.checkpoint = centers[1];
      save();
      home();
    });
    await page.reload();
    assert.ok(await page.evaluate(() => $('station').textContent === 'Glassworks  /  00:00' &&
      $('links').querySelectorAll('.cut').length === 3 && $('menu').firstElementChild.dataset.action === 'continue'));
    console.log('New game and saved checkpoint title screens passed');
    assert.deepEqual(errors, []);
    console.log('Offline audio, vehicle, mute, sliders and pause passed');
  } finally {await browser.close();}
})();
