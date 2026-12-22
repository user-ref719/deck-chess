/** The server's only source of time, so that tests can replace it. */
export interface Time {
  /** Milliseconds on a steady clock that never jumps; useful only for differences. */
  now(): number;
  date(): Date;
  /** Returns a function that cancels the call. */
  after(delayMs: number, callback: () => void): () => void;
}

/** Errors in a callback go to `onError`: a bug in one room must not stop the games in all others. */
export const systemTime = (onError: (error: unknown) => void): Time => ({
  now: () => performance.now(),
  date: () => new Date(),
  after: (delayMs, callback) => {
    const guarded = (): void => {
      try {
        callback();
      } catch (error) {
        onError(error);
      }
    };
    const timer = setTimeout(guarded, delayMs);
    return () => clearTimeout(timer);
  },
});
