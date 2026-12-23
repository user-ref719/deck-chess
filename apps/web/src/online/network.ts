/** What a socket reports. Nothing is reported any more after `close` has been called on it. */
export interface SocketEvents {
  opened(): void;
  received(text: string): void;
  closed(code: number): void;
}

export interface Socket {
  send(text: string): void;
  close(): void;
}

export interface Clock {
  /** Milliseconds; useful only for differences, but the same in all tabs. */
  now(): number;
  /** Returns a function that cancels the call. */
  after(delayMs: number, callback: () => void): () => void;
}

/** Everything a connection needs from the outside world, so that tests can replace it. */
export interface Network extends Clock {
  /** Succeeds once the game server itself has answered. A sleeping server is woken up by the question. */
  checkServer(): Promise<void>;
  openSocket(events: SocketEvents): Socket;
}

const ANSWER_TIMEOUT_MS = 10_000;

/** Reads the address in the site's settings; `https://` may be left out. Undefined if there is none. */
export const readServerUrl = (text: string | undefined): URL | undefined => {
  const address = text?.trim();
  if (!address) return undefined;
  const withScheme = /^https?:\/\//i.test(address) ? address : `https://${address}`;
  try {
    return new URL(withScheme);
  } catch {
    return undefined;
  }
};

const socketUrl = (serverUrl: URL): URL => {
  const url = new URL('/ws', serverUrl);
  url.protocol = serverUrl.protocol === 'https:' ? 'wss:' : 'ws:';
  return url;
};

export const browserClock: Clock = {
  // Not performance.now(): it may stand still while a phone sleeps.
  now: () => Date.now(),
  after: (delayMs, callback) => {
    const timer = setTimeout(callback, delayMs);
    return () => clearTimeout(timer);
  },
};

export const browserNetwork = (serverUrl: URL): Network => ({
  ...browserClock,
  checkServer: async () => {
    // While the server sleeps, its host may answer in its place. The browser lets us read only the
    // server's own answer, because only that one carries the header that allows it.
    const signal = AbortSignal.timeout(ANSWER_TIMEOUT_MS);
    const answer = await fetch(new URL('/health', serverUrl), { cache: 'no-store', signal });
    if (!answer.ok) throw new Error(`The server answered with status ${answer.status}`);
  },
  openSocket: events => {
    const socket = new WebSocket(socketUrl(serverUrl));
    const listening = new AbortController();
    const { signal } = listening;
    socket.addEventListener('open', () => events.opened(), { signal });
    socket.addEventListener('message', ({ data }) => events.received(String(data)), { signal });
    socket.addEventListener('close', ({ code }) => events.closed(code), { signal });
    return {
      send: text => socket.send(text),
      close: () => {
        listening.abort();
        socket.close();
      },
    };
  },
});
