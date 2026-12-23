import { expect, type Locator, type Page, type WebSocketRoute } from '@playwright/test';
import type { ClientMessage } from '../../apps/server/src/protocol.ts';

const FILES = 'abcdefgh';

export interface RoomChoice {
  timeControl?: string;
  setupTime?: '1 minute' | '2 minutes' | '5 minutes';
  /** The number of games; without it the room is for free play. */
  seriesLength?: 4 | 6 | 8;
}

export interface LocalChoice {
  seriesLength?: 4 | 6 | 8;
  setups?: readonly [string, string];
}

export interface ComputerChoice {
  level: 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8;
  seriesLength?: 4 | 6 | 8;
}

/** One person with a browser of their own. */
export class Player {
  readonly page: Page;
  readonly name: string;
  readonly #connections: WebSocketRoute[] = [];
  #server: WebSocketRoute | undefined;
  #isOffline = false;

  private constructor(page: Page, name: string) {
    this.page = page;
    this.name = name;
  }

  static async open(page: Page, name: string): Promise<Player> {
    const player = new Player(page, name);
    page.on('pageerror', error => {
      throw error;
    });
    await player.#controlNetwork();
    return player;
  }

  /** The same person opens the site once more in the same browser. */
  async openTab(): Promise<Player> {
    return Player.open(await this.page.context().newPage(), this.name);
  }

  button(name: string | RegExp): Locator {
    return this.page.getByRole('button', { name, exact: true });
  }

  text(text: string | RegExp): Locator {
    return this.page.getByText(text);
  }

  link(name: string): Locator {
    return this.page.getByRole('link', { name, exact: true });
  }

  option(name: string): Locator {
    return this.page.getByRole('radio', { name, exact: true });
  }

  async createRoom({ timeControl = '5 + 3', setupTime = '1 minute', seriesLength }: RoomChoice = {}): Promise<string> {
    await this.page.goto('/');
    await this.option('Friend').check();
    await this.page.getByLabel('Your name').fill(this.name);
    await this.chooseFormat(seriesLength);
    await this.option(timeControl).check();
    await this.option(setupTime).check();
    await this.button('Create a link').click();
    return await this.page.locator('.link').innerText();
  }

  async chooseFormat(seriesLength: RoomChoice['seriesLength']): Promise<void> {
    await this.option(seriesLength ? `${seriesLength} games` : 'Free play').check();
  }

  /** Two people share this page; both setups are given in the order of the players. */
  async startOnOneDevice({ seriesLength, setups }: LocalChoice = {}): Promise<void> {
    await this.page.goto('/');
    await this.option('Same device').check();
    await this.chooseFormat(seriesLength);
    await this.button('Start').click();
    for (const index of [0, 1] as const) {
      await expect(this.text(`Player ${index + 1}: build your setup`)).toBeVisible();
      if (setups) await this.submitSetup(setups[index]);
      else await this.submitClassicalSetup();
    }
  }

  /** Leads to the setup of the first game. */
  async startAgainstComputer({ level, seriesLength }: ComputerChoice): Promise<void> {
    await this.page.goto('/');
    await this.option('Computer').check();
    await this.page.getByRole('radio', { name: `Level ${level},` }).check();
    await this.chooseFormat(seriesLength);
    await this.button('Play').click();
  }

  async join(inviteLink: string): Promise<void> {
    await this.page.goto(inviteLink);
    await this.page.getByLabel('Your name').fill(this.name);
    await this.button('Join the game').click();
  }

  async submitClassicalSetup(): Promise<void> {
    await this.button('Classical').click();
    await this.button('Ready').click();
  }

  async submitSetup(code: string): Promise<void> {
    await this.button('My decks').click();
    await this.importSetup(code);
    await this.button('Ready').click();
  }

  /** The saved setups have to be open. */
  async importSetup(code: string): Promise<void> {
    await this.page.getByLabel('Setup code to import').fill(code);
    await this.button('Import').click();
  }

  /** Takes a piece out of the pocket and presses a square with it, as on a phone. */
  async placeFromPocket(piece: string, square: string): Promise<void> {
    await this.button(piece).first().click();
    await this.pressSquare(square);
  }

  async resign(): Promise<void> {
    await this.button('Resign').click();
    await this.button('Yes, resign').click();
  }

  /** Presses a button that saves a file. */
  async download(label: string): Promise<{ name: string; text: string }> {
    const [file] = await Promise.all([this.page.waitForEvent('download'), this.button(label).click()]);
    let text = '';
    for await (const chunk of await file.createReadStream()) text += String(chunk);
    return { name: file.suggestedFilename(), text };
  }

  async expectScore(gameNumber: string, score: string): Promise<void> {
    await expect(this.page.getByLabel('Score')).toHaveText(new RegExp(`^${gameNumber}\\s*\\S.*\\s${score}\\s`));
  }

  /** The codes in one of the lists of earlier setups, the latest one first. */
  async expectEarlierSetups(label: string, codes: readonly string[]): Promise<void> {
    const strips = this.page.getByRole('list', { name: label }).getByRole('img');
    await expect(strips).toHaveCount(codes.length);
    for (const [index, code] of codes.entries()) await expect(strips.nth(index)).toHaveAccessibleName(code);
  }

  /** Goes around the page, as somebody would who wants to cheat. */
  sendToServer(message: ClientMessage): void {
    this.#server?.send(JSON.stringify(message));
  }

  /** Clicks the two squares of a move on the board, from whichever side this player sees it. */
  async move(from: string, to: string): Promise<void> {
    await expect(this.text('Your move')).toBeVisible({ timeout: 15_000 });
    await this.press(from, to);
  }

  /**
   * Moves of both players on one device. Each one has to be on the screen before the next begins: the page
   * redraws the board after a move, and no human is fast enough to pick up a piece before that.
   */
  async moveInTurns(moves: readonly (readonly [from: string, to: string])[]): Promise<void> {
    const played = this.page.getByRole('list', { name: 'Moves' }).getByRole('button');
    for (const [from, to] of moves) {
      const count = await played.count();
      await this.press(from, to);
      await expect(played).toHaveCount(count + 1);
    }
  }

  /** Clicks two squares, whether or not that is a move now. */
  async press(from: string, to: string): Promise<void> {
    await this.pressSquare(from);
    await this.pressSquare(to);
  }

  async drag(from: string, to: string): Promise<void> {
    const [start, end] = [await this.#centerOf(from), await this.#centerOf(to)];
    await this.page.mouse.move(start.x, start.y);
    await this.page.mouse.down();
    await this.page.mouse.move(end.x, end.y, { steps: 5 });
    await this.page.mouse.up();
  }

  /** The squares on which pieces stand, once they have stopped moving. */
  async piecesOnBoard(): Promise<string[]> {
    const board = await this.#board();
    const pieces = this.page.locator('cg-board > piece:not(.anim):not(.dragging):not(.ghost):not(.fading)');
    const boxes = await pieces.evaluateAll(all => all.map(piece => piece.getBoundingClientRect()).map(({ x, y }) => ({ x, y })));
    const cell = board.width / 8;
    return boxes.map(({ x, y }) => {
      const [column, row] = [Math.round((x - board.x) / cell), Math.round((y - board.y) / cell)];
      return board.isWhiteBelow ? `${FILES.charAt(column)}${8 - row}` : `${FILES.charAt(7 - column)}${row + 1}`;
    });
  }

  /** Cuts the page off from the server, as a phone in a tunnel is. */
  goOffline(): void {
    this.#isOffline = true;
    for (const connection of this.#connections.splice(0)) void connection.close({ code: 1001 });
  }

  goOnline(): void {
    this.#isOffline = false;
  }

  async pressSquare(square: string): Promise<void> {
    const [board, center] = [await this.#board(), await this.#centerOf(square)];
    const position = { x: center.x - board.x, y: center.y - board.y };
    await this.page.locator('cg-board').click({ position, force: true });
  }

  async #board(): Promise<{ x: number; y: number; width: number; height: number; isWhiteBelow: boolean }> {
    const box = await this.page.locator('cg-board').boundingBox();
    if (!box) throw new Error('No board is shown');
    return { ...box, isWhiteBelow: (await this.page.locator('.cg-wrap.orientation-white').count()) > 0 };
  }

  async #centerOf(square: string): Promise<{ x: number; y: number }> {
    const board = await this.#board();
    const [column, row] = [FILES.indexOf(square.charAt(0)), Number(square.charAt(1)) - 1];
    const [x, y] = board.isWhiteBelow ? [column, 7 - row] : [7 - column, row];
    return { x: board.x + ((x + 0.5) * board.width) / 8, y: board.y + ((y + 0.5) * board.height) / 8 };
  }

  async #controlNetwork(): Promise<void> {
    await this.page.route('**/health', route => (this.#isOffline ? route.abort() : route.continue()));
    await this.page.routeWebSocket('**/ws', connection => {
      this.#connections.push(connection);
      this.#server = connection.connectToServer();
    });
  }
}
