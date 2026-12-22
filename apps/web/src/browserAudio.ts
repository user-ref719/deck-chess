import type { SoundName } from './soundCues.ts';
import type { AudioSystem } from './soundPlayer.ts';

/** Written out one by one, because Vite looks for exactly this form when it builds the site. */
const FILES: Record<SoundName, URL> = {
  move: new URL('./sounds/move.wav', import.meta.url),
  capture: new URL('./sounds/capture.wav', import.meta.url),
  win: new URL('./sounds/win.wav', import.meta.url),
  loss: new URL('./sounds/loss.wav', import.meta.url),
  draw: new URL('./sounds/draw.wav', import.meta.url),
  notify: new URL('./sounds/notify.wav', import.meta.url),
};

export const browserAudio: AudioSystem = {
  now: () => performance.now(),
  download: async sound => {
    const answer = await fetch(FILES[sound]);
    if (!answer.ok) throw new Error(`No sound: status ${answer.status}`);
    return answer.arrayBuffer();
  },
  createContext: () => new AudioContext({ latencyHint: 'interactive' }),
};

/** Browsers differ in which of these they accept as the touch that allows sound; none accepts every pointerdown. */
const TOUCHES = ['pointerup', 'touchend', 'click', 'keydown'] as const;

/** Calls `callback` on every touch, before anything else reacts to it. Returns a function that stops it. */
export const onTouch = (callback: () => void): (() => void) => {
  for (const name of TOUCHES) window.addEventListener(name, callback, { capture: true, passive: true });
  return () => {
    for (const name of TOUCHES) window.removeEventListener(name, callback, { capture: true });
  };
};
