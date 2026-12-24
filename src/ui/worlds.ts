import { normalizeSeed, randomSeed } from '../sim/random';
import { $ } from './hud';

/** The seed lives in the address, so a link shares the world and a reload stays in it. */
export function seedFromAddress(): string {
  const url = new URL(location.href), seed = normalizeSeed(url.searchParams.get('seed') ?? '') || randomSeed();
  url.searchParams.set('seed', seed);
  history.replaceState(null, '', url);
  return seed;
}

export function setUpWorlds(seed: string, onOpen: () => void): void {
  const dialog = $<HTMLDialogElement>('worlds'), input = $<HTMLInputElement>('seed-input'), button = $('world');
  button.textContent = 'World ' + seed;
  $('seed').textContent = seed;
  button.onclick = () => {
    onOpen();
    button.blur();
    input.value = '';
    dialog.returnValue = '';
    dialog.showModal();
    input.focus();
  };
  dialog.onclose = () => {
    if (dialog.returnValue !== 'go') return;
    const url = new URL(location.href);
    url.searchParams.set('seed', normalizeSeed(input.value) || randomSeed());
    location.assign(url);
  };
}
