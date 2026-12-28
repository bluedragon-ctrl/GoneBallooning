import { dayAt } from '../sim/time';
import { $, download, fileName } from './dom';
import type { NewPhoto, Photo, PhotoStore } from './photos';
import { starRow, subjectWords } from './words';

const caption = (p: Pick<Photo, 'place' | 'time' | 'sky'>) => `${p.place}, day ${dayAt(p.time) + 1}, ${p.sky}`;
/** The same with the name of what is in it in front, as a tooltip or the name of a file. */
const full = (p: Pick<Photo, 'place' | 'time' | 'sky' | 'subjects'>) => {
  const what = subjectWords(p.subjects);
  return what ? `${what.name}, ${caption(p)}` : caption(p);
};

/** The window with the photos of all worlds: small ones to choose from, or one large. */
export class Album {
  private photos: Photo[] = [];
  private urls: string[] = [];
  /** The one shown large. */
  private open: { photo: Photo; picture: Blob | null } | null = null;
  /** The button to delete has been pressed once. */
  private sure = false;

  constructor(private readonly store: PhotoStore, private readonly onOpen: () => void) {
    const dialog = $<HTMLDialogElement>('album');
    $('photo-back').onclick = () => this.list();
    $('photo-newer').onclick = () => void this.step(-1);
    $('photo-older').onclick = () => void this.step(1);
    $('photo-save').onclick = () => {
      if (this.open?.picture) this.toFile(this.open.photo, this.open.picture);
    };
    $('photo-favourite').onclick = () => void this.favour();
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
      $('photo-list').replaceChildren();
      $<HTMLImageElement>('photo-large').removeAttribute('src');
      this.forget();
    };
  }

  add(photo: NewPhoto, picture: Blob): Promise<Photo | null> {
    return this.store.add(photo, picture);
  }

  toFile(photo: Pick<Photo, 'place' | 'time' | 'sky' | 'subjects'>, picture: Blob): void {
    download(picture, fileName(full(photo), 'jpg'));
  }

  /** Opens the window, with this photo large if one is named. */
  async show(id?: number): Promise<void> {
    const dialog = $<HTMLDialogElement>('album');
    const photos = await this.store.list();
    if (dialog.open) return;
    this.photos = photos;
    const photo = this.photos.find((p) => p.id === id);
    if (photo) void this.enlarge(photo);
    else this.list();
    this.onOpen();
    dialog.showModal();
  }

  private list(): void {
    this.open = null;
    this.forget();
    $('photo-one').hidden = true;
    $('photo-all').hidden = false;
    $('photo-none').hidden = this.photos.length > 0;
    $('photo-list').replaceChildren(...this.photos.map((photo) => {
      const b = document.createElement('button'), image = document.createElement('img');
      b.type = 'button';
      const { stars = 0 } = subjectWords(photo.subjects) ?? {};
      b.title = full(photo);
      b.ariaLabel = full(photo) + (stars ? `, ${stars} of 3 stars` : '');
      b.classList.toggle('favourite', photo.favourite);
      image.alt = '';
      image.src = this.url(photo.thumb);
      b.append(image, starRow(stars));
      b.onclick = () => void this.enlarge(photo);
      return b;
    }));
  }

  private async enlarge(photo: Photo): Promise<void> {
    const open = { photo, picture: null as Blob | null }, at = this.photos.indexOf(photo);
    this.open = open;
    this.forget();
    $('photo-all').hidden = true;
    $('photo-one').hidden = false;
    $<HTMLImageElement>('photo-large').src = this.url(photo.thumb); // until the large one is there
    $<HTMLImageElement>('photo-large').alt = full(photo);
    $<HTMLButtonElement>('photo-newer').disabled = at <= 0;
    $<HTMLButtonElement>('photo-older').disabled = at >= this.photos.length - 1;
    $<HTMLButtonElement>('photo-save').disabled = true;
    this.buttons();
    const picture = await this.store.picture(photo.id);
    if (this.open !== open || !picture) return;
    open.picture = picture;
    $<HTMLButtonElement>('photo-save').disabled = false;
    $<HTMLImageElement>('photo-large').src = this.url(picture);
  }

  private buttons(sure = false): void {
    const { photo } = this.open!, { favourite } = photo, heart = $('photo-favourite'), bin = $('photo-delete');
    this.sure = sure;
    heart.ariaPressed = String(favourite);
    heart.ariaLabel = heart.title = favourite ? 'No longer a favourite' : 'Favourite: the album never lets it go';
    bin.ariaLabel = bin.title = sure ? 'Press again to delete this photo' : 'Delete';
    bin.classList.toggle('sure', sure);
    const what = sure ? null : subjectWords(photo.subjects), world = `World ${photo.seed}`;
    $('photo-title').replaceChildren(...(what ? [what.name, ' ', starRow(what.stars)] : [sure ? 'Delete this photo?' : caption(photo)]));
    $('photo-with').textContent = what?.others ?? '';
    $('photo-about').textContent = sure ? 'Press again to delete it' : what ? caption(photo) : world;
    $('photo-world').textContent = what ? `, ${world}` : '';
  }

  private async step(by: number): Promise<void> {
    const next = this.open && this.photos[this.photos.indexOf(this.open.photo) + by];
    if (next) await this.enlarge(next);
  }

  private async favour(): Promise<void> {
    const { open } = this;
    if (!open || !(await this.store.favour(open.photo.id, !open.photo.favourite))) return;
    open.photo.favourite = !open.photo.favourite;
    if (this.open === open) this.buttons();
  }

  private async remove(): Promise<void> {
    const { open, photos } = this;
    if (!open) return;
    if (!this.sure) return this.buttons(true);
    if (!(await this.store.remove(open.photo.id))) return;
    const at = photos.indexOf(open.photo);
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
