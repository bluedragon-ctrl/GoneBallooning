import { render } from '../src/sound/callSounds';
import { DRAFTS, IN_GAME } from './calls';

/** The listening page for draft calls: /preview/calls.html on the dev server. */

/** Sounds and pictures still to be made. */
const waiting: (() => void)[] = [];
const CALLS = [...DRAFTS, ...IN_GAME];
const RATE = 44100, VERDICTS = ['Good', 'Nearly', 'No'], KEY = 'gone-ballooning/call-drafts';
const el = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const away = el<HTMLInputElement>('away'), wind = el<HTMLInputElement>('wind'), list = el('list'), text = el<HTMLTextAreaElement>('text');

let notes: Record<string, { verdict?: string; note?: string }> = {};
try { notes = JSON.parse(localStorage.getItem(KEY) ?? '{}'); } catch { /* starts empty */ }

function summary(): void {
  text.value = (DRAFTS.length ? DRAFTS : CALLS).map(({ id, name }) => {
    const n = notes[id];
    return `${name}: ${[n?.verdict ?? 'not rated', n?.note].filter(Boolean).join(', ')}`;
  }).join('\n');
}
function keep(): void {
  try { localStorage.setItem(KEY, JSON.stringify(notes)); } catch { /* lasts until the page closes */ }
  summary();
}

/** Strength of each tone over time, from 80 Hz to 8 kHz, high ones at the top. */
function picture(canvas: HTMLCanvasElement, x: Float32Array): void {
  const W = 220, H = 88, N = 1024, c = canvas.getContext('2d')!, image = c.createImageData(W, H), power = new Float32Array(W * H);
  canvas.width = W;
  canvas.height = H;
  for (let i = 0; i < W; i++) {
    const from = Math.floor((i / W) * x.length - N / 2);
    for (let j = 0; j < H; j++) {
      const w = (2 * Math.PI * 80 * 100 ** (1 - j / (H - 1))) / RATE, k = 2 * Math.cos(w);
      let a = 0, b = 0;
      for (let n = 0; n < N; n += 1) {
        const v = (x[from + n] ?? 0) * (0.5 - 0.5 * Math.cos((2 * Math.PI * n) / N)) + k * a - b;
        b = a;
        a = v;
      }
      power[j * W + i] = a * a + b * b - k * a * b;
    }
  }
  const top = power.reduce((m, v) => Math.max(m, v), 1e-9), stops = [[30, 21, 48], [122, 53, 120], [240, 110, 110], [255, 236, 190]];
  power.forEach((v, i) => {
    const s = Math.max(0, 1 + Math.log10(v / top + 1e-9) / 4.2) * 3, k = Math.min(2, Math.floor(s)), f = s - k;
    for (let q = 0; q < 3; q++) image.data[i * 4 + q] = stops[k][q] * (1 - f) + stops[k + 1][q] * f;
    image.data[i * 4 + 3] = 255;
  });
  c.putImageData(image, 0, 0);
}

interface Rig { ctx: AudioContext; in: GainNode; air: BiquadFilterNode; echo: GainNode; wind: GainNode }
let rig: Rig | null = null, playing: { source: AudioBufferSourceNode; line: Animation } | null = null;

function start(): Rig {
  const ctx = new AudioContext(), gain = (v: number) => new GainNode(ctx, { gain: v }), noise = ctx.createBuffer(1, 5 * ctx.sampleRate, ctx.sampleRate), hall = ctx.createBuffer(2, 1.6 * ctx.sampleRate, ctx.sampleRate);
  noise.getChannelData(0).forEach((_, i, d) => { d[i] = 2 * Math.random() - 1; });
  for (const c of [0, 1]) hall.getChannelData(c).forEach((_, i, d) => { d[i] = (2 * Math.random() - 1) * Math.exp((-4.5 * i) / d.length); });
  const air = new BiquadFilterNode(ctx, { type: 'lowpass', Q: 0.3 }), echo = gain(0), into = gain(1), breeze = gain(0), out = new DynamicsCompressorNode(ctx, { threshold: -6, ratio: 12 });
  into.connect(air).connect(out).connect(ctx.destination);
  air.connect(new ConvolverNode(ctx, { buffer: hall })).connect(echo).connect(out);
  const blow = new AudioBufferSourceNode(ctx, { buffer: noise, loop: true });
  blow.connect(new BiquadFilterNode(ctx, { type: 'bandpass', frequency: 380, Q: 0.8 })).connect(breeze).connect(out);
  blow.start();
  return { ctx, in: into, air, echo, wind: breeze };
}

function tune(): void {
  const d = Number(away.value);
  el('metres').textContent = `${d} m`;
  if (!rig) return;
  const t = rig.ctx.currentTime;
  rig.in.gain.setTargetAtTime(1 / (1 + (d / 90) ** 2), t, 0.05);
  rig.air.frequency.setTargetAtTime(1500 + 14000 * Math.exp(-d / 90), t, 0.05);
  rig.echo.gain.setTargetAtTime(0.05 + 0.2 * Math.min(1, d / 200), t, 0.05);
  rig.wind.gain.setTargetAtTime(wind.checked ? 0.16 : 0, t, 0.3);
}

const turns: Record<string, number> = {};
for (const call of CALLS) {
  const box = document.createElement('section');
  box.innerHTML = '<button class="play"><canvas></canvas><svg viewBox="0 0 40 40" aria-hidden="true"><circle cx="20" cy="20" r="20" fill="#ffb59e"/><path d="M15 11v18l15-9z" fill="#2d1420"/></svg><i></i></button><h2></h2><p></p><div class="say" role="group"></div><input class="note" placeholder="Note, such as too high or too long">';
  const find = <T extends Element>(q: string) => box.querySelector(q) as T, canvas = find<HTMLCanvasElement>('canvas'), line = find<HTMLElement>('i'), note = find<HTMLInputElement>('input'), say = find('.say'), play = find<HTMLButtonElement>('.play');
  find('h2').textContent = call.name;
  find('p').textContent = call.about;
  play.setAttribute('aria-label', `Play: ${call.name}`);
  say.setAttribute('aria-label', `Verdict: ${call.name}`);
  note.id = `note-${call.id}`;
  note.setAttribute('aria-label', `Note: ${call.name}`);
  note.value = notes[call.id]?.note ?? '';
  note.oninput = () => { notes[call.id] = { ...notes[call.id], note: note.value.trim() }; keep(); };
  const buttons = VERDICTS.map((v) => {
    const b = document.createElement('button');
    b.textContent = v;
    b.onclick = () => { notes[call.id] = { ...notes[call.id], verdict: notes[call.id]?.verdict === v ? undefined : v }; mark(); keep(); };
    say.append(b);
    return b;
  });
  const mark = () => buttons.forEach((b, i) => b.setAttribute('aria-pressed', String(notes[call.id]?.verdict === VERDICTS[i])));
  mark();
  let sound: Float32Array<ArrayBuffer> | undefined;
  waiting.push(() => { if (!sound) picture(canvas, (sound = render(call.sing, 1, RATE))); });
  play.onclick = () => {
    try { rig ??= start(); } catch { el('done').textContent = 'This browser cannot play sound here.'; return; }
    void rig.ctx.resume();
    tune();
    playing?.source.stop();
    playing?.line.cancel();
    const turn = (turns[call.id] = (turns[call.id] ?? 0) + 1);
    const first = !sound;
    if (turn > 1 || !sound) sound = render(call.sing, turn, RATE);
    const shown = sound;
    const buffer = rig.ctx.createBuffer(1, sound.length, RATE), source = new AudioBufferSourceNode(rig.ctx, { buffer }), level = new GainNode(rig.ctx, { gain: call.loud ?? 1 });
    buffer.copyToChannel(sound, 0);
    source.connect(level).connect(rig.in);
    source.start(rig.ctx.currentTime + 0.03);
    playing = { source, line: line.animate([{ left: '0', opacity: 1 }, { left: '100%', opacity: 1 }], (1000 * sound.length) / RATE) };
    if (turn > 1 || first) setTimeout(() => picture(canvas, shown), 60);
  };
  list.append(box);
}
/** One sound after the other, so that the page can be used meanwhile. */
function next(): void {
  waiting.shift()?.();
  if (waiting.length) setTimeout(next, 30);
}
setTimeout(next, 60);
away.oninput = wind.onchange = tune;
summary();
el('copy').onclick = () => navigator.clipboard.writeText(text.value).then(() => { el('done').textContent = 'Copied'; }, () => { text.select(); el('done').textContent = 'Select the text below and copy it'; });
