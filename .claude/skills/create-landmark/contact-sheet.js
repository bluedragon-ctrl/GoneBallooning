// Run in the page of the dev server (javascript_tool). Draws several landmarks into one picture over the game, each with
// a person and two deer in front of it to judge the size by. Then take one screenshot.
//   await landmarkSheet([['windmill', 75, 15], ['abbey', 80, 18]])   kind, metres away, metres above its foot, optional hour
// Up to six per sheet. Use a throwaway seed: it moves the balloon.
window.landmarkSheet = async (list) => {
  const { sim, view, stage } = game, b = sim.balloon, screen = stage.renderer.domElement;
  document.getElementById('sheet')?.remove();
  const sheet = document.createElement('canvas'), g = sheet.getContext('2d'), W = innerWidth, H = innerHeight;
  const cols = list.length > 4 ? 3 : Math.min(2, list.length), rows = Math.ceil(list.length / cols), w = W / cols, h = H / rows;
  Object.assign(sheet, { id: 'sheet', width: W, height: H });
  sheet.style = `position:fixed;inset:0;z-index:99;width:${W}px;height:${H}px`;
  document.body.append(sheet);
  for (const [i, [kind, away, above, hour = 14]] of list.entries()) {
    game.setWeather('clear');
    sim.time = Math.ceil(sim.time / 1200) * 1200 + ((hour - 8) / 24) * 1200;
    const l = game.goToLandmark(kind, away, above);
    if (!l) continue;
    // beside the line of sight, a third of the way back towards the camera
    const dx = (b.x - l.x) / away, dz = (b.z - l.z) / away, near = away * 0.36, x = l.x + dx * near + dz * 9, z = l.z + dz * near - dx * 9;
    const person = view.balloon.pilot.clone(), tall = 2.3 / 1.35; // the pilot's model begins at the rim of the basket
    person.visible = true;
    person.scale.y = tall;
    person.position.set(x - view.origin.x, sim.land.surface(x, z) - 1.08 * tall, z - view.origin.z);
    stage.scene.add(person);
    sim.wildlife.add(x + dz * 5, z - dx * 5, ['buck', 'doe'], Math.random);
    b.hovering = true;
    view.rig.setView('basket');
    view.rig.pitch = 0.05;
    for (let k = 0; k < 3; k++) view.draw(0.016, 0.016, 1, b);
    const s = Math.min(screen.width / w, screen.height / h);
    g.drawImage(screen, (screen.width - w * s) / 2, (screen.height - h * s) / 2, w * s, h * s, (i % cols) * w, Math.floor(i / cols) * h, w, h);
    stage.scene.remove(person);
    await new Promise((r) => setTimeout(r, 60));
  }
};
