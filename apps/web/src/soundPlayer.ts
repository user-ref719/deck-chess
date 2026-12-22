import { type Cue, SOUND_NAMES, type SoundName, type Sounds } from './soundCues.ts';

/** Everything the player needs from the browser, so that tests can replace it. */
export interface AudioSystem {
  /** Milliseconds; useful only for differences. */
  now(): number;
  download(sound: SoundName): Promise<ArrayBuffer>;
  /** May throw if the browser has no audio. */
  createContext(): AudioContext;
}

/** A sound that could not start within this time belongs to the past. */
const MAX_DELAY_MS = 500;

/**
 * Plays the site's sounds. Browsers allow that only after the first touch, so until then `play` does
 * nothing. Whatever goes wrong with a sound, the site must not notice it.
 */
export class SoundPlayer implements Sounds {
  readonly #audio: AudioSystem;
  readonly #files = new Map<SoundName, Promise<ArrayBuffer>>();
  readonly #buffers = new Map<SoundName, AudioBuffer>();
  #context: AudioContext | undefined;
  #output: GainNode | undefined;
  #isMuted: boolean;

  constructor(audio: AudioSystem, isMuted: boolean) {
    this.#audio = audio;
    this.#isMuted = isMuted;
    if (!isMuted) this.#downloadAll();
  }

  set isMuted(isMuted: boolean) {
    this.#isMuted = isMuted;
    if (this.#output) this.#output.gain.value = isMuted ? 0 : 1;
    if (isMuted) return;
    this.#downloadAll();
    this.wake();
  }

  /** To be called on every touch: the first one opens the audio, and a phone may close it again later. */
  wake(): void {
    if (this.#isMuted) return;
    try {
      if (!this.#context) this.#open();
      void this.#makeReady(SOUND_NAMES).catch(() => {});
    } catch {
      // The browser has no audio.
    }
  }

  play(cues: readonly Cue[]): void {
    if (this.#isMuted || !this.#context) return;
    const names = cues.map(({ sound }) => sound);
    const askedAt = this.#audio.now();
    const start = (): void => {
      if (!this.#isMuted && this.#audio.now() - askedAt <= MAX_DELAY_MS) this.#start(cues);
    };
    if (this.#isReady(names)) start();
    else void this.#makeReady(names).then(start).catch(() => {});
  }

  #open(): void {
    const context = this.#audio.createContext();
    this.#output = context.createGain();
    this.#output.connect(context.destination);
    this.#context = context;
  }

  #isReady(names: readonly SoundName[]): boolean {
    return this.#context?.state === 'running' && names.every(sound => this.#buffers.has(sound));
  }

  async #makeReady(names: readonly SoundName[]): Promise<void> {
    const context = this.#context;
    if (!context || this.#isReady(names)) return;
    const resumed = context.state === 'running' ? undefined : context.resume();
    await Promise.all([resumed, ...names.map(sound => this.#load(sound, context))]);
  }

  #start(cues: readonly Cue[]): void {
    const [context, output] = [this.#context, this.#output];
    if (!context || !output) return;
    for (const { sound, at, rate, volume } of cues) {
      const source = context.createBufferSource();
      const gain = context.createGain();
      source.buffer = this.#buffers.get(sound) ?? null;
      source.playbackRate.value = rate;
      gain.gain.value = volume;
      source.connect(gain).connect(output);
      source.start(context.currentTime + at);
    }
  }

  #downloadAll(): void {
    for (const sound of SOUND_NAMES) if (!this.#buffers.has(sound)) void this.#download(sound);
  }

  #download(sound: SoundName): Promise<ArrayBuffer> {
    const known = this.#files.get(sound);
    if (known) return known;
    const file = this.#audio.download(sound);
    this.#files.set(sound, file);
    // Forgotten, so that a later touch tries again.
    file.catch(() => this.#files.delete(sound));
    return file;
  }

  /** Several calls may wait for the same file; decoding empties it, so each one gets a copy. */
  async #load(sound: SoundName, context: AudioContext): Promise<void> {
    if (this.#buffers.has(sound)) return;
    const file = await this.#download(sound);
    this.#buffers.set(sound, await context.decodeAudioData(file.slice(0)));
  }
}
