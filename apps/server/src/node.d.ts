// Only the parts of Node that the server uses, so that no type package is needed.
declare module 'node:sqlite' {
  type SqlValue = string | number | null;

  interface Statement {
    run(...values: SqlValue[]): unknown;
    all(...values: SqlValue[]): Record<string, SqlValue>[];
  }

  export class DatabaseSync {
    constructor(path: string);
    exec(sql: string): void;
    prepare(sql: string): Statement;
    close(): void;
  }
}

declare const process: {
  readonly env: Readonly<Record<string, string | undefined>>;
  on(signal: 'SIGINT' | 'SIGTERM', handler: () => void): void;
};
