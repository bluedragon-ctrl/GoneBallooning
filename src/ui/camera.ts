import { CFG } from '../config';
import { subjectName } from '../data/photos';
import { frameShare } from '../render/photo';
import type { WorldView } from '../render/worldView';
import { GENERATOR_VERSION } from '../sim/save';
import type { Simulation } from '../sim/simulation';
import type { Sound } from '../sound/sound';
import type { Album } from './album';
import { $ } from './dom';
import type { Messages } from './messages';
import type { Entry, NewPhoto } from './photos';
import type { SaveStore } from './saves';
import type { TouchLayout } from './touch';
import { rareWord, skyWords, starRow, subjectWords } from './words';

const { width: WIDTH, height: HEIGHT, thumb: THUMB, quality } = CFG.camera;
/** The finished photo shows in the corner for so many seconds. */
const PRINT_SECONDS = 4;
/** Remembered in the browser, like the hints for the first flight. */
const TOLD = 'cameraTold';

const jpeg = (canvas: HTMLCanvasElement) => new Promise<Blob>((yes, no) => canvas.toBlob((b) => (b ? yes(b) : no(new Error('no picture'))), 'image/jpeg', quality));
const sheet = (width: number, height: number) => Object.assign(document.createElement('canvas'), { width, height });

/** Pixels in rows from the bottom up become a JPEG picture and a small one. */
async function develop(pixels: Uint8Array): Promise<{ picture: Blob; thumb: Blob }> {
  const large = sheet(WIDTH, HEIGHT), small = sheet(THUMB.width, THUMB.height), ink = large.getContext('2d')!, image = ink.createImageData(WIDTH, HEIGHT), row = WIDTH * 4;
  for (let y = 0; y < HEIGHT; y++) image.data.set(pixels.subarray((HEIGHT - 1 - y) * row, (HEIGHT - y) * row), y * row);
  for (let i = 3; i < image.data.length; i += 4) image.data[i] = 255; // what shines through leaves its mark there
  ink.putImageData(image, 0, 0);
  const paint = small.getContext('2d')!;
  paint.imageSmoothingQuality = 'high';
  paint.drawImage(large, 0, 0, THUMB.width, THUMB.height);
  const [picture, thumb] = await Promise.all([jpeg(large), jpeg(small)]);
  return { picture, thumb };
}

/** The camera: its frame, the shutter, and the print that shows for a moment. The flight goes on meanwhile (decided by the user). */
export class CameraScreen {
  private out = false;
  private busy = false;
  private shape = '';
  private left = 0;
  private url = '';

  constructor(private readonly sim: Simulation, private readonly view: WorldView, private readonly sound: Sound, private readonly messages: Messages, private readonly store: SaveStore, private readonly album: Album, private readonly layout: TouchLayout) {
    const button = (id: string, act: () => void) => {
      $(id).onclick = () => {
        act();
        $(id).blur();
      };
    };
    button('camera-button', () => this.toggle());
    button('shutter', () => this.shoot());
    button('album-button', () => void album.show());
    button('journal-button', () => this.journal());
    button('journal-touch', () => this.journal());
    button('cam', () => this.nextView());
  }

  toggle(): void {
    this.view.rig.toggleCamera();
    this.explain();
  }

  /** The next view. With touch controls the camera is one of them. */
  nextView(): void {
    this.view.rig.nextView(this.layout.on);
    this.explain();
  }

  /** Tells how the camera works when it is first out. */
  private explain(): void {
    if (this.view.rig.view !== 'camera' || this.store.setting(TOLD) === 'on') return;
    this.store.keepSetting(TOLD, 'on');
    this.messages.flash(this.layout.on ? 'The round button takes a photo, two fingers zoom. The eye puts the camera away.' : 'X takes a photo, the wheel zooms. P puts the camera away.', 7);
  }

  journal(): void {
    void this.album.showJournal();
  }

  /** Takes a photo, if the camera is out and done with the last one. */
  shoot(): void {
    if (this.busy || this.view.rig.view !== 'camera') return;
    this.busy = true;
    void this.take().catch(() => this.messages.flash('This photo did not come out.')).finally(() => { this.busy = false; });
  }

  private async take(): Promise<void> {
    const { sim, view, album } = this, { glass, eye } = view.rig, { balloon: b } = sim;
    const about: Omit<NewPhoto, 'thumb'> = {
      seed: sim.seed, generator: GENERATOR_VERSION, time: sim.time, place: sim.land.nameAt(b.x, b.z), sky: skyWords(sim),
      x: eye.x, y: eye.y, z: eye.z, yaw: glass.yaw, pitch: glass.pitch, zoom: glass.shown, subjects: view.subjects(),
    };
    const pixels = view.photo();
    this.sound.shutter();
    $('blink').getAnimations().forEach((a) => a.cancel());
    $('blink').animate([{ opacity: 0 }, { opacity: 0.85, offset: 0.3 }, { opacity: 0 }], 220);
    const { picture, thumb } = await develop(await pixels), photo = await album.add({ ...about, thumb }, picture), fresh = await album.discover(photo ?? { ...about, thumb }, picture);
    if (!photo) this.messages.flash('This browser has no room for the photo. Press the small picture to save it as a file.', PRINT_SECONDS * 2);
    this.print(thumb, about, fresh, photo ? PRINT_SECONDS : PRINT_SECONDS * 2, photo ? () => void album.show(photo.id) : () => album.toFile(about, picture));
  }

  private print(picture: Blob, { place, subjects }: Pick<NewPhoto, 'place' | 'subjects'>, fresh: readonly Entry[], seconds: number, open: () => void): void {
    const print = $('print'), what = subjectWords(subjects), image = print.querySelector('img')!;
    URL.revokeObjectURL(this.url);
    image.src = this.url = URL.createObjectURL(picture);
    const others = fresh.filter((e) => !e.main).map((e) => subjectName(e.subject));
    print.querySelector('span')!.replaceChildren(...(what ? [fresh.some((e) => e.main) ? `New: ${what.name}` : what.name, ' ', starRow(what.stars)] : [place]));
    const rare = rareWord(what?.first), more = others.length ? `New: ${others.join(' and ')}` : '';
    print.querySelector('small')!.replaceChildren(rare, rare && more ? ' · ' : '', more);
    print.onclick = () => {
      print.blur();
      this.left = 0;
      open();
    };
    print.hidden = false;
    print.getAnimations().forEach((a) => a.cancel());
    if (!matchMedia('(prefers-reduced-motion:reduce)').matches) print.animate([{ transform: 'translateY(24px) rotate(3deg)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 260, easing: 'ease-out' });
    this.left = seconds;
  }

  /** Call every frame. */
  update(dt: number): void {
    const { rig } = this.view, out = rig.view === 'camera';
    if (out !== this.out) {
      this.out = out;
      document.documentElement.classList.toggle('photographing', out);
      $('camera').hidden = $('shoot').hidden = !out;
      $('camera-button').ariaPressed = String(out);
    }
    if (this.left > 0 && (this.left -= dt) <= 0) this.left = 0;
    if (!this.left) $('print').hidden = true;
    if (!out) return;
    const share = frameShare(innerWidth / innerHeight), tall = share * innerHeight, shape = `${((tall * WIDTH) / HEIGHT).toFixed(1)}px ${tall.toFixed(1)}px`;
    if (shape !== this.shape) {
      this.shape = shape;
      [$('camera').style.width, $('camera').style.height] = shape.split(' ');
    }
    const zoom = `${rig.glass.shown.toFixed(1)}×`;
    if ($('camera-zoom').textContent !== zoom) $('camera-zoom').textContent = zoom;
  }
}
