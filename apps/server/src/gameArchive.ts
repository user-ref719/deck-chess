import { DatabaseSync } from 'node:sqlite';
import type { Result } from './protocol.ts';

export interface FinishedGame {
  finishedAt: Date;
  result: Result;
  reason: string;
  pgn: string;
}

/** Finished games in a SQLite file; `:memory:` as path keeps them in memory only. */
export class GameArchive {
  readonly #database: DatabaseSync;

  constructor(path: string) {
    this.#database = new DatabaseSync(path);
    this.#database.exec(`
      CREATE TABLE IF NOT EXISTS games (
        id INTEGER PRIMARY KEY,
        finished_at TEXT NOT NULL,
        result TEXT NOT NULL,
        reason TEXT NOT NULL,
        pgn TEXT NOT NULL
      ) STRICT
    `);
  }

  save({ finishedAt, result, reason, pgn }: FinishedGame): void {
    this.#database
      .prepare('INSERT INTO games (finished_at, result, reason, pgn) VALUES (?, ?, ?, ?)')
      .run(finishedAt.toISOString(), result, reason, pgn);
  }

  close(): void {
    this.#database.close();
  }
}
