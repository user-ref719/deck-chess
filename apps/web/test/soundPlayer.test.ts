import { deepEqual, equal } from 'node:assert/strict';
import { describe, test } from 'node:test';
import { type Cue, NOTIFICATION, SOUND_NAMES, type SoundName } from '../src/soundCues.ts';
import { SoundPlayer } from '../src/soundPlayer.ts';

const settle = (): Promise<void> => new Promise(resolve => setTimeout(resolve, 0));

interface Started {
  sound: SoundName | undefined;
  when: number;
  rate: number;
  volume: number;
}

/** A browser's audio in which every sound file is as many bytes long as its place in the list of names. */
class FakeAudio {
  readonly started: Started[] = [];
  readonly downloads: SoundName[] = [];
  readonly output = { gain: { value: 1 }, connect: () => {} };
  time = 0;
  isAllowed = true;
  isOffline = false;
  hasAudio = true;
  contexts = 0;
  state = 'suspended';
  #waiting: (() => void)[] = [];

  now = (): number => this.time;

  download = async (sound: SoundName): Promise<ArrayBuffer> => {
    this.downloads.push(sound);
    if (this.isOffline) throw new Error('offline');
    return new ArrayBuffer(SOUND_NAMES.indexOf(sound) + 1);
  };

  createContext = (): AudioContext => {
    if (!this.hasAudio) throw new Error('no audio');
    this.contexts += 1;
    const audio = this;
    const gains = [this.output];
    // Only what the player uses, hence the cast.
    return {
      currentTime: 100,
      destination: {},
      get state() {
        return audio.state;
      },
      resume: () => this.#resume(),
      decodeAudioData: async (file: ArrayBuffer) => ({ length: file.byteLength }),
      createGain: () => gains.pop() ?? { gain: { value: 1 }, connect: () => {} },
      createBufferSource: () => this.#source(),
    } as unknown as AudioContext;
  };

  /** Like the browser, which answers only once it allows sound. */
  allow(): void {
    this.isAllowed = true;
    this.state = 'running';
    for (const go of this.#waiting.splice(0)) go();
  }

  #resume(): Promise<void> {
    if (!this.isAllowed) return new Promise(resolve => void this.#waiting.push(resolve));
    this.state = 'running';
    return Promise.resolve();
  }

  #source() {
    const source = { buffer: undefined as { length: number } | undefined, playbackRate: { value: 1 }, volume: { value: 1 } };
    return {
      set buffer(buffer: { length: number }) {
        source.buffer = buffer;
      },
      playbackRate: source.playbackRate,
      connect: (gain: { gain: { value: number } }) => {
        source.volume = gain.gain;
        return gain;
      },
      start: (when: number) => {
        const sound = SOUND_NAMES[(source.buffer?.length ?? 0) - 1];
        this.started.push({ sound, when, rate: source.playbackRate.value, volume: source.volume.value });
      },
    };
  }
}

const begin = (changes: Partial<Pick<FakeAudio, 'isAllowed' | 'isOffline' | 'hasAudio'>> = {}, isMuted = false) => {
  const audio = Object.assign(new FakeAudio(), changes);
  return { audio, player: new SoundPlayer(audio, isMuted) };
};

describe('the sound player', () => {
  test('starts every sound of a pattern at its time, speed and volume', async () => {
    const { audio, player } = begin();
    player.wake();
    await settle();
    const cues: Cue[] = [
      { sound: 'capture', at: 0, rate: 1, volume: 1 },
      { sound: 'notify', at: 0.2, rate: 1.5, volume: 0.5 },
    ];
    player.play(cues);
    deepEqual(audio.started, [
      { sound: 'capture', when: 100, rate: 1, volume: 1 },
      { sound: 'notify', when: 100.2, rate: 1.5, volume: 0.5 },
    ]);
  });

  test('has the files before the first touch and opens the audio only then', async () => {
    const { audio, player } = begin();
    deepEqual(audio.downloads, [...SOUND_NAMES]);
    player.play(NOTIFICATION);
    await settle();
    deepEqual([audio.contexts, audio.started], [0, []]);
    player.wake();
    player.play(NOTIFICATION);
    await settle();
    deepEqual([audio.contexts, audio.started.length], [1, 1]);
  });

  test('drops a sound that the browser held back for too long', async () => {
    const { audio, player } = begin({ isAllowed: false });
    player.wake();
    player.play(NOTIFICATION);
    audio.time = 3000;
    audio.allow();
    await settle();
    equal(audio.started.length, 0);
    player.play(NOTIFICATION);
    equal(audio.started.length, 1);
  });

  test('comes back by itself after a phone has closed the audio', async () => {
    const { audio, player } = begin();
    player.wake();
    await settle();
    audio.state = 'interrupted';
    player.play(NOTIFICATION);
    await settle();
    equal(audio.started.length, 1);
  });

  test('without audio or files the site goes on, and a later touch loads the files', async () => {
    const silent = begin({ hasAudio: false }).player;
    silent.wake();
    silent.play(NOTIFICATION);

    const { audio, player } = begin({ isOffline: true });
    player.wake();
    player.play(NOTIFICATION);
    await settle();
    equal(audio.started.length, 0);
    audio.isOffline = false;
    player.wake();
    await settle();
    player.play(NOTIFICATION);
    equal(audio.started.length, 1);
  });

  test('is silent while it is off, also in the middle of a sound', async () => {
    const { audio, player } = begin({}, true);
    player.wake();
    player.play(NOTIFICATION);
    await settle();
    deepEqual([audio.downloads, audio.contexts], [[], 0]);
    player.isMuted = false;
    await settle();
    player.play(NOTIFICATION);
    deepEqual([audio.started.length, audio.output.gain.value], [1, 1]);
    player.isMuted = true;
    player.play(NOTIFICATION);
    deepEqual([audio.started.length, audio.output.gain.value], [1, 0]);
  });
});
