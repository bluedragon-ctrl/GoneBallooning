import type { CallId } from '../data/calls';
import { CALL_SOUNDS, render } from './callSounds';

/** Makes the calls away from the main thread: a pack of wolves takes long enough to make the picture stutter. */
onmessage = ({ data: { call, turn, rate } }: MessageEvent<{ call: CallId; turn: number; rate: number }>) => {
  const sound = render(CALL_SOUNDS[call], turn, rate);
  postMessage({ call, turn, sound }, { transfer: [sound.buffer] });
};
