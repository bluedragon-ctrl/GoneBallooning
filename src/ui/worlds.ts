import { normalizeSeed, randomSeed } from '../sim/random';
import { plainRecords, readRecords } from '../sim/records';
import { parseSave, toSave, type SaveData } from '../sim/save';
import type { Simulation } from '../sim/simulation';
import { $, download, fileName } from './dom';
import { readPhotos, writePhotos } from './photoFile';
import type { PhotoStore } from './photos';
import type { RecordBook } from './recordBook';
import { chooseWorld, type Autosave, type Opening, type SaveStore } from './saves';

const addressOf = (seed: string) => {
  const url = new URL(location.href);
  url.searchParams.set('seed', seed);
  return url;
};
const km = (save: SaveData) => (save.balloon.distance / 1000).toFixed(1) + ' km';

/** The seed lives in the address, so a link shares the world. Journeys never do: they stay in the player's browser. */
export function openWorld(store: SaveStore): Opening {
  const handed: unknown = history.state?.journey;
  const opening = chooseWorld(new URL(location.href).searchParams.get('seed'), typeof handed === 'string' ? parseSave(handed) : null, store);
  history.replaceState(null, '', addressOf(opening.seed));
  return opening;
}

/** Reloads the page into a journey. The history entry carries it over, which works without browser storage too. */
function openJourney(save: SaveData): void {
  history.replaceState({ journey: JSON.stringify(save) }, '', addressOf(save.seed));
  location.reload();
}

/** The dialog for changing worlds and for journeys in files. */
export function setUpWorlds(sim: Simulation, store: SaveStore, photos: PhotoStore, records: RecordBook, autosave: Autosave, onOpen: () => void): void {
  const dialog = $<HTMLDialogElement>('worlds'), input = $<HTMLInputElement>('seed-input'), button = $('world'), list = $('journeys');
  const file = $<HTMLInputElement>('file'), note = $('file-note'), replace = $('replace');
  let waiting: SaveData | null = null;
  const tell = (text: string, ask: SaveData | null = null, button = 'Replace my journey') => {
    note.textContent = text;
    waiting = ask;
    replace.hidden = !ask;
    replace.textContent = button;
  };
  const go = (seed: string) => location.assign(addressOf(seed)); // leaving the page saves this journey

  button.title = `World ${sim.seed}: share it, open another, or keep your journey in a file`;
  $('seed').textContent = sim.seed;
  button.onclick = () => {
    onOpen();
    button.blur();
    input.value = '';
    tell('');
    const others = store.list().filter((j) => j.save.seed !== sim.seed);
    $('others').hidden = !others.length;
    list.replaceChildren(...others.map(({ save }) => {
      const b = document.createElement('button'), name = document.createElement('span');
      b.type = 'button';
      name.textContent = save.seed;
      b.append(name, km(save));
      b.onclick = () => go(save.seed);
      return b;
    }));
    dialog.returnValue = '';
    dialog.showModal();
    input.focus();
  };
  dialog.onclose = () => {
    if (dialog.returnValue === 'go') go(normalizeSeed(input.value) || randomSeed());
  };

  const open = (save: SaveData) => {
    if (save.seed === sim.seed) autosave.stop(); // or leaving would write the old journey over the new one
    openJourney(save);
  };
  $('save-file').onclick = async () => {
    const save = toSave(sim), text = JSON.stringify({ ...save, records: plainRecords(records.best) }, null, 2);
    tell('Packing your photos…');
    const all = await photos.all(), parts = await writePhotos(all).catch(() => null);
    download(new Blob(parts ? [text.slice(0, text.lastIndexOf('}')), ',\n  "photos": ', ...parts, '\n}\n'] : [text], { type: 'application/json' }), fileName(save.seed, 'json'));
    tell(parts ? `Saved to your downloads, with ${all.album.length} photos and ${all.journal.length} discoveries.` : 'Saved to your downloads, but without your photos: they could not be read.');
  };
  $('load-file').onclick = () => file.click();
  file.onchange = async () => {
    const chosen = file.files?.[0];
    file.value = '';
    if (!chosen) return;
    tell('Reading the file…');
    let save: SaveData | null = null, more: ReturnType<typeof readPhotos> = null;
    try {
      const { photos: packed, records: theirs, ...journey } = JSON.parse(await chosen.text()); // the journey goes on alone, because it is carried to the next page
      save = parseSave(JSON.stringify(journey));
      more = readPhotos(packed);
      if (save) records.add(readRecords(theirs));
    } catch { /* told below */ }
    if (!save) return tell('This file is not a journey from this game.');
    const added = more && (await photos.addAll(more)), told = added ? `Added from the file: ${added.photos} photos and ${added.discoveries} discoveries. ` : '';
    autosave.auto();
    const mine = store.load(save.seed)?.save, other = !!mine && (mine.time !== save.time || mine.balloon.distance !== save.balloon.distance);
    const question = other ? `You already have a journey in world ${save.seed}, ${km(mine)} long. The one in the file is ${km(save)} long and would replace it.` : '';
    if (more && !added) tell(`This browser has no room for the photos in the file. ${question}`, save, other ? undefined : 'Open the journey');
    else if (other) tell(told + question, save);
    else open(save);
  };
  replace.onclick = () => {
    if (waiting) open(waiting);
  };
}
