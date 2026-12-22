// Only the parts of Node that the tests use, so that no type package is needed.
declare module 'node:fs' {
  export function mkdtempSync(prefix: string): string;
  export function rmSync(path: string, options: { recursive: boolean }): void;
}

declare module 'node:os' {
  export function tmpdir(): string;
}

declare module 'node:path' {
  export function join(...parts: string[]): string;
}

declare module 'node:http' {
  interface ClientRequest {
    on(event: 'upgrade', listener: (response: unknown, socket: Socket) => void): void;
    end(): void;
  }

  interface Socket {
    write(data: Uint8Array): void;
    on(event: 'close' | 'error', listener: () => void): void;
    resume(): void;
    destroy(): void;
  }

  export function request(options: { port: number; path: string; headers: Record<string, string> }): ClientRequest;
}
