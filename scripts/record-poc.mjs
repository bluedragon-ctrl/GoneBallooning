// Runs the land, wind and flight code of poc/balloon-poc.html, unchanged, and records
// what it gives for the POC's own seed. tests/poc-parity.test.ts compares the port with it.
import fs from 'node:fs';

const html = fs.readFileSync(new URL('../poc/balloon-poc.html', import.meta.url), 'utf8');
const cut = (from, to) => {
  const a = html.indexOf(from), b = html.indexOf(to, a);
  if (a < 0 || b < 0) throw new Error(`POC section not found: ${from}`);
  return html.slice(a, b);
};
const code = `
  const V3 = () => ({ x: 0, y: 0, z: 0, addScaledVector(v, k) { this.x += v.x * k; this.y += v.y * k; this.z += v.z * k; } });
  const B = { pos: V3(), vel: V3() }, keys = {}, now = { wind: 1 };
  let burn = false, vent = false, played = false, dist = 0;
  ${cut('const CFG = {', '/* ================= STAGE')}
  ${cut('const W1 = {', 'const STREAKS')}
  ${cut('B.heat = .52;', 'function pose(')}
  return {
    B, now, land, placeName, wind, fly,
    input(b, v) { burn = b; vent = v; if (b || v) played = true; },
    tick(dt) { clock += dt; }, setClock(t) { clock = t; }, dist: () => dist,
  };`;
const poc = new Function(code)();

const land = [];
for (let i = 0; i < 400; i++) {
  const a = i * 2.4, r = i * i * 0.35, x = Math.cos(a) * r, z = Math.sin(a) * r;
  const { h, w, mount, marsh, lake, warm } = poc.land(x, z);
  land.push({ x, z, h, biome: [...w], mount, marsh, lake, warm, name: poc.placeName(x, z) });
}
const wind = [];
for (let i = 0; i < 200; i++) {
  const x = Math.cos(i) * i * 60, z = Math.sin(i) * i * 60, y = (i * 7) % 300, time = i * 11, strength = 0.55 + (i % 5) * 0.3, out = {};
  poc.setClock(time);
  poc.now.wind = strength;
  poc.wind(x, z, y, out);
  wind.push({ x, z, y, time, strength, wx: out.x, wz: out.z });
}
// a flight with hovering, burning, coasting, venting and a landing
poc.setClock(0);
poc.now.wind = 1;
const start = [-2201, 21, 933], flight = [];
[poc.B.pos.x, poc.B.pos.y, poc.B.pos.z] = start;
const inputs = [[5, 0, 0], [9, 1, 0], [30, 0, 0], [6, 0, 1], [20, 1, 0], [40, 0, 0], [60, 0, 1]];
for (const [seconds, b, v] of inputs) {
  poc.input(!!b, !!v);
  for (let i = 0; i < seconds * 60; i++) {
    poc.tick(1 / 60);
    poc.fly(1 / 60);
    if (i % 60 === 59) flight.push([poc.B.pos.x, poc.B.pos.y, poc.B.pos.z, poc.B.vel.y, poc.B.heat, poc.dist()]);
  }
}
const file = new URL('../tests/fixtures/poc-seed-11.json', import.meta.url);
fs.mkdirSync(new URL('.', file), { recursive: true });
fs.writeFileSync(file, JSON.stringify({ land, wind, start, inputs, flight }) + '\n');
console.log(`recorded ${land.length} land, ${wind.length} wind, ${flight.length} flight samples`);
