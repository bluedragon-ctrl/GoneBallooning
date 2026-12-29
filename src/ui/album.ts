import { discoveryName, DISCOVERIES, type Subject } from '../data/photos';
import type { Records } from '../sim/records';
import { dayAt } from '../sim/time';
import { $, download, fileName } from './dom';
import { allHintLines } from './hints';
import { entriesOf, type Entry, type NewPhoto, type Photo, type PhotoStore } from './photos';
import { recordLines } from './recordBook';
import { rareWord, starRow, subjectWords } from './words';

const caption = (p: Pick<Photo, 'place' | 'time' | 'sky'>) => `${p.place}, day ${dayAt(p.time) + 1}, ${p.sky}`;
/** The same with the name of what is in it in front, as a tooltip or the name of a file. */
const full = (p: Pick<Photo, 'place' | 'time' | 'sky' | 'subjects'>) => {
  const what = subjectWords(p.subjects);
  return what ? `${what.name}, ${caption(p)}` : caption(p);
};

type Page = Subject['kind'] | 'records' | 'hints';
/** The pages of the journal. */
const PAGES: readonly (readonly [Page, string])[] = [['animal', 'Animals'], ['landmark', 'Landmarks'], ['sky', 'Night sky'], ['records', 'Records'], ['hints', 'Hints']];

/** A photo from the album, or with `entry` one from the journal, named after that discovery. */
interface Shown { photo: Photo; entry?: Entry }

/** The window with the photos of all worlds, or the journal with the best of each discovery: small ones to choose from, or one large. */
export class Album {
  /** Those the arrows lead through. */
  private photos: Shown[] = [];
  private entries: Entry[] = [];
  private page: Page = 'animal';
  private urls: string[] = [];
  /** The one shown large. */
  private open: (Shown & { picture: Blob | null }) | null = null;
  /** The button to delete has been pressed once. */
  private sure = false;

  constructor(private readonly store: PhotoStore, private readonly records: Records, private readonly onOpen: () => void) {
    const dialog = $<HTMLDialogElement>('album');
    $('photo-back').onclick = () => (this.open?.entry ? this.journal() : this.list());
    $('photo-newer').onclick = () => void this.step(-1);
    $('photo-older').onclick = () => void this.step(1);
    $('photo-save').onclick = () => {
      if (this.open?.picture) this.toFile(this.open.photo, this.open.picture);
    };
    $('photo-favourite').onclick = () => void this.favour();
    $('photo-journal').onclick = () => void this.choose();
    $('photo-delete').onclick = () => void this.remove();
    dialog.onclick = (e) => {
      if (this.open && e.target === dialog) dialog.close(); // beside the photo
    };
    addEventListener('keydown', (e) => { // on the window, because the button that was pressed last may be gone, and the focus with it
      if (this.open && (e.code === 'ArrowLeft' || e.code === 'ArrowRight')) void this.step(e.code === 'ArrowLeft' ? -1 : 1);
    });
    dialog.onclose = () => {
      this.open = null;
      this.photos = [];
      this.entries = [];
      $('photo-list').replaceChildren();
      $('journal-list').replaceChildren();
      $<HTMLImageElement>('photo-large').removeAttribute('src');
      this.forget();
    };
  }

  add(photo: NewPhoto, picture: Blob): Promise<Photo | null> {
    return this.store.add(photo, picture);
  }

  /** Writes what is in a photo into the journal, and returns what is new in it. */
  async discover(photo: Entry['photo'], picture: Blob): Promise<Entry[]> {
    return (await this.store.discover(photo, picture)) ?? [];
  }

  toFile(photo: Pick<Photo, 'place' | 'time' | 'sky' | 'subjects'>, picture: Blob): void {
    download(picture, fileName(full(photo), 'jpg'));
  }

  /** Opens the window, with this photo large if one is named. */
  async show(id?: number): Promise<void> {
    const [photos, entries] = await Promise.all([this.store.list(), this.store.journal()]);
    this.appear(() => {
      this.photos = photos.map((photo) => ({ photo }));
      this.entries = entries;
      const shown = this.photos.find((p) => p.photo.id === id);
      if (shown) void this.enlarge(shown);
      else this.list();
    });
  }

  async showJournal(): Promise<void> {
    const entries = await this.store.journal();
    this.appear(() => {
      this.entries = entries;
      this.journal();
    });
  }

  /** Whether the journal is open, or a photo from it. */
  get inJournal(): boolean {
    return $<HTMLDialogElement>('album').open && (this.open ? !!this.open.entry : !$('journal-all').hidden);
  }

  private appear(fill: () => void): void {
    const dialog = $<HTMLDialogElement>('album');
    if (document.querySelector('dialog[open]')) return;
    fill();
    this.onOpen();
    dialog.showModal();
  }

  private turnTo(part: 'photo-all' | 'journal-all' | 'photo-one'): void {
    this.forget();
    for (const id of ['photo-all', 'journal-all', 'photo-one']) $(id).hidden = id !== part;
  }

  private list(): void {
    this.open = null;
    this.turnTo('photo-all');
    $('photo-none').hidden = this.photos.length > 0;
    $('photo-list').replaceChildren(...this.photos.map((shown) => {
      const { photo } = shown, b = document.createElement('button'), { stars = 0 } = subjectWords(photo.subjects) ?? {};
      b.type = 'button';
      b.title = full(photo);
      b.ariaLabel = full(photo) + (stars ? `, ${stars} of 3 stars` : '');
      b.classList.toggle('favourite', photo.favourite);
      b.append(this.small(photo), starRow(stars));
      b.onclick = () => void this.enlarge(shown);
      return b;
    }));
  }

  /** Only what has been found, and how many there are. What is missing is not shown (decided by the user). */
  private journal(): void {
    this.open = null;
    this.turnTo('journal-all');
    const all = this.entries.flatMap((entry) => { // one that this version of the game does not know stays in the browser, but is not shown
      const name = discoveryName(entry.subject);
      return name ? [{ entry, name }] : [];
    });
    $('journal-pages').replaceChildren(...PAGES.map(([kind, title]) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.ariaPressed = String(kind === this.page);
      b.textContent = kind === 'records' || kind === 'hints' ? title : `${title} ${all.filter((e) => e.entry.subject.kind === kind).length} of ${DISCOVERIES[kind]}`;
      b.onclick = () => {
        this.page = kind;
        this.journal();
        $('journal-pages').querySelector<HTMLElement>('[aria-pressed=true]')?.focus();
      };
      return b;
    }));
    const here = all.filter((e) => e.entry.subject.kind === this.page).sort((a, b) => a.name.localeCompare(b.name));
    const records = this.page === 'records', lines = records ? recordLines(this.records) : [];
    const hints = this.page === 'hints' ? allHintLines() : [];
    $('journal-none').hidden = here.length + lines.length + hints.length > 0;
    $('journal-none').textContent = records ? 'Nothing here yet. Records come by themselves while you fly.' : 'Nothing found here yet. Take the camera out and photograph what you meet.';
    $('journal-hints').hidden = !hints.length;
    $('journal-hints').replaceChildren(...hints);
    $('journal-about').hidden = this.page === 'hints';
    $('journal-about').textContent = records ? 'The best of all your worlds. A file of your journey, from the Journeys window, holds them too.' : 'What you find in any world stays here, with its best photo. A file of your journey, from the Journeys window, holds it too.';
    $('journal-records').hidden = !lines.length;
    $('journal-records').replaceChildren(...lines.map(({ what, best, about }) => {
      const line = document.createElement('li'), more = document.createElement('small'), value = document.createElement('b');
      more.textContent = about;
      value.textContent = best;
      line.append(what, value, more);
      return line;
    }));
    $('journal-list').hidden = !here.length;
    this.photos = here.map(({ entry }) => ({ entry, photo: { ...entry.photo, id: entry.photo.id ?? 0, favourite: false, subjects: [entry.subject, ...(entry.photo.subjects ?? []).filter((s) => s.id !== entry.subject.id || s.kind !== entry.subject.kind)] } }));
    $('journal-list').replaceChildren(...here.map(({ entry: { photo, subject }, name }, i) => {
      const b = document.createElement('button'), title = document.createElement('b'), about = document.createElement('small');
      b.type = 'button';
      title.textContent = name;
      const rare = rareWord(subject);
      about.append(rare, rare ? ' · ' : '', `${photo.place}, day ${dayAt(photo.time) + 1}, world ${photo.seed}`);
      b.append(this.small(photo), title, starRow(subject.stars ?? 0), about);
      b.onclick = () => void this.enlarge(this.photos[i]);
      return b;
    }));
  }

  private small(photo: Pick<Photo, 'thumb'>): HTMLImageElement {
    const image = document.createElement('img');
    image.alt = '';
    image.src = this.url(photo.thumb);
    return image;
  }

  private async enlarge(shown: Shown): Promise<void> {
    const { photo, entry } = shown, open = { ...shown, picture: null as Blob | null }, at = this.photos.indexOf(shown), name = (id: string, text: string) => { $(id).ariaLabel = $(id).title = text; };
    this.open = open;
    this.turnTo('photo-one');
    $<HTMLImageElement>('photo-large').src = this.url(photo.thumb); // until the large one is there
    $<HTMLImageElement>('photo-large').alt = full(photo);
    $<HTMLButtonElement>('photo-newer').disabled = at <= 0;
    $<HTMLButtonElement>('photo-older').disabled = at >= this.photos.length - 1;
    name('photo-newer', entry ? 'Previous (←)' : 'Newer photo (←)');
    name('photo-older', entry ? 'Next (→)' : 'Older photo (→)');
    name('photo-back', entry ? 'Journal' : 'All photos');
    $('photo-favourite').hidden = $('photo-delete').hidden = !!entry;
    $<HTMLButtonElement>('photo-save').disabled = true;
    this.buttons();
    const picture = await (entry ? this.store.shot(entry.key) : this.store.picture(photo.id));
    if (this.open !== open || !picture) return;
    open.picture = picture;
    $<HTMLButtonElement>('photo-save').disabled = false;
    $<HTMLImageElement>('photo-large').src = this.url(picture);
  }

  private buttons(sure = false): void {
    const { photo, entry } = this.open!, { favourite } = photo, heart = $('photo-favourite'), bin = $('photo-delete'), book = $('photo-journal');
    this.sure = sure;
    heart.ariaPressed = String(favourite);
    heart.ariaLabel = heart.title = favourite ? 'No longer a favourite' : 'Favourite: the album never lets it go';
    bin.ariaLabel = bin.title = sure ? 'Press again to delete this photo' : 'Delete';
    bin.classList.toggle('sure', sure);
    const [mine] = entry ? [] : entriesOf(photo), inJournal = !!mine && this.entries.some((e) => e.key === mine.key && e.photo.id === photo.id);
    book.hidden = !mine;
    book.ariaPressed = String(inJournal);
    if (mine) book.ariaLabel = book.title = inJournal ? `The journal shows this photo for: ${discoveryName(mine.subject)}` : `Show this photo in the journal for: ${discoveryName(mine.subject)}`;
    const what = sure ? null : subjectWords(photo.subjects), world = `World ${photo.seed}`;
    $('photo-title').replaceChildren(...(what ? [what.name, ' ', starRow(what.stars)] : [sure ? 'Delete this photo?' : caption(photo)]));
    $('photo-with').textContent = what?.others ?? '';
    const rare = rareWord(what?.first);
    $('photo-rare').replaceChildren(rare, rare ? ' · ' : '');
    $('photo-about').textContent = sure ? 'Press again to delete it' : what ? caption(photo) : world;
    $('photo-world').textContent = what ? `, ${world}` : '';
  }

  private async step(by: number): Promise<void> {
    const { open } = this, next = open && this.photos[this.photos.findIndex((p) => p.photo === open.photo) + by];
    if (next) await this.enlarge(next);
  }

  private async favour(): Promise<void> {
    const { open } = this;
    if (!open || !(await this.store.favour(open.photo.id, !open.photo.favourite))) return;
    open.photo.favourite = !open.photo.favourite;
    if (this.open === open) this.buttons();
  }

  /** The journal shows this photo from now on. */
  private async choose(): Promise<void> {
    const { open } = this;
    if (!open || open.entry || !(await this.store.choose(open.photo))) return;
    this.entries = await this.store.journal();
    if (this.open === open) this.buttons();
  }

  private async remove(): Promise<void> {
    const { open, photos } = this;
    if (!open || open.entry) return;
    if (!this.sure) return this.buttons(true);
    if (!(await this.store.remove(open.photo.id))) return;
    const at = photos.findIndex((p) => p.photo === open.photo);
    if (at >= 0) photos.splice(at, 1);
    if (this.open !== open) return;
    const next = photos[at] ?? photos[at - 1];
    if (next) await this.enlarge(next);
    else this.list();
  }

  private url(picture: Blob): string {
    const url = URL.createObjectURL(picture);
    this.urls.push(url);
    return url;
  }

  private forget(): void {
    for (const url of this.urls.splice(0)) URL.revokeObjectURL(url);
  }
}
