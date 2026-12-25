import { normalizeSeed, randomSeed } from '../sim/random';
import { parseSave, toSave, type SaveData } from '../sim/save';
import type { Simulation } from '../sim/simulation';
import { $ } from './dom';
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

function download(save: SaveData): void {
  const a = document.createElement('a'), url = URL.createObjectURL(new Blob([JSON.stringify(save, null, 2)], { type: 'application/json' }));
  a.href = url;
  a.download = `gone-ballooning-${save.seed.replace(/[^\p{L}\p{N}]+/gu, '-')}.json`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

/** The dialog for changing worlds and for journeys in files. */
export function setUpWorlds(sim: Simulation, store: SaveStore, autosave: Autosave, onOpen: () => void): void {
  const dialog = $<HTMLDialogElement>('worlds'), input = $<HTMLInputElement>('seed-input'), button = $('world'), list = $('journeys');
  const file = $<HTMLInputElement>('file'), note = $('file-note'), replace = $('replace');
  let waiting: SaveData | null = null;
  const tell = (text: string, ask: SaveData | null = null) => {
    note.textContent = text;
    waiting = ask;
    replace.hidden = !ask;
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
  $('save-file').onclick = () => {
    download(toSave(sim));
    tell('Saved to your downloads.');
  };
  $('load-file').onclick = () => file.click();
  file.onchange = async () => {
    const chosen = file.files?.[0];
    file.value = '';
    if (!chosen) return;
    const save = parseSave(await chosen.text().catch(() => ''));
    if (!save) return tell('This file is not a journey from this game.');
    autosave.auto();
    const mine = store.load(save.seed)?.save;
    if (mine && (mine.time !== save.time || mine.balloon.distance !== save.balloon.distance)) {
      tell(`You already have a journey in world ${save.seed}, ${km(mine)} long. The one in the file is ${km(save)} long and would replace it.`, save);
    } else open(save);
  };
  replace.onclick = () => {
    if (waiting) open(waiting);
  };
}
